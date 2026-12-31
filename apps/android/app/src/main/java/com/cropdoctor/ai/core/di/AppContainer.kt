package com.cropdoctor.ai.core.di

import android.content.Context
import androidx.room.Room
import com.cropdoctor.ai.BuildConfig
import com.cropdoctor.ai.core.cache.UserScopedCache
import com.cropdoctor.ai.core.network.AuthInterceptor
import com.cropdoctor.ai.core.network.NetworkMonitor
import com.cropdoctor.ai.core.network.ServerHealthChecker
import com.cropdoctor.ai.core.network.TokenRefreshAuthenticator
import com.cropdoctor.ai.data.local.CropDoctorDatabase
import com.cropdoctor.ai.data.prefs.SessionPreferences
import com.cropdoctor.ai.data.remote.AndroidSendOtpRequest
import com.cropdoctor.ai.data.remote.AndroidVerifyOtpRequest
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.ProfileUpdateRequest
import com.cropdoctor.ai.data.remote.SupabaseAuthApi
import com.cropdoctor.ai.domain.model.DeviceTokenDeactivateRequest
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.tasks.await
import com.cropdoctor.ai.data.repository.AuthRepository
import com.cropdoctor.ai.data.repository.FarmRepository
import com.cropdoctor.ai.data.repository.OfflineFirstFarmRepository
import com.cropdoctor.ai.data.repository.Phase5Repository
import com.cropdoctor.ai.data.repository.ProfileRepository
import com.cropdoctor.ai.data.repository.RemoteProfileRepository
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.data.repository.DefaultScanRepository
import com.cropdoctor.ai.data.repository.SupabaseAuthRepository
import com.cropdoctor.ai.localization.LanguageManager
import com.cropdoctor.ai.data.remote.SupabaseRefreshRequest
import com.cropdoctor.ai.data.remote.SupabaseTokenResponse
import com.cropdoctor.ai.domain.model.UserSession
import com.google.gson.Gson
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

class AppContainer(private val context: Context) {
    val contextApp: Context get() = context
    val languageManager = LanguageManager(context)
    val networkMonitor = NetworkMonitor(context)
    val sessionPreferences = SessionPreferences(context)

    val database: CropDoctorDatabase = Room.databaseBuilder(
        context,
        CropDoctorDatabase::class.java,
        "cropdoctor_local.db",
    ).addMigrations(CropDoctorDatabase.MIGRATION_1_2, CropDoctorDatabase.MIGRATION_2_3).build()

    private val loggingInterceptor = HttpLoggingInterceptor().apply {
        level = if (BuildConfig.DEBUG) HttpLoggingInterceptor.Level.BASIC else HttpLoggingInterceptor.Level.NONE
    }

    private val sharedConnectionPool = okhttp3.ConnectionPool(5, 5, TimeUnit.MINUTES)

    private val supabaseClient = OkHttpClient.Builder()
        .connectionPool(sharedConnectionPool)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .addInterceptor(loggingInterceptor)
        .build()

    private val authGson = Gson()

    private val tokenRefreshAuthenticator = TokenRefreshAuthenticator(
        sessionPrefs = sessionPreferences,
        refreshCall = refreshCall@{ refreshToken, fallbackEmail ->
            val supabaseUrl = BuildConfig.SUPABASE_URL.trim().trimEnd('/')
            val anonKey = BuildConfig.SUPABASE_ANON_KEY.trim()
            if (supabaseUrl.isBlank() || anonKey.isBlank()) return@refreshCall null

            val bodyJson = authGson.toJson(SupabaseRefreshRequest(refreshToken))
            val req = Request.Builder()
                .url("$supabaseUrl/auth/v1/token?grant_type=refresh_token")
                .addHeader("apikey", anonKey)
                .addHeader("Content-Type", "application/json")
                .post(bodyJson.toRequestBody("application/json".toMediaType()))
                .build()

            supabaseClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@refreshCall null
                val raw = resp.body?.string() ?: return@refreshCall null
                val dto = runCatching {
                    authGson.fromJson(raw, SupabaseTokenResponse::class.java)
                }.getOrNull() ?: return@refreshCall null
                val access = dto.accessToken ?: return@refreshCall null
                val refresh = dto.refreshToken ?: return@refreshCall null
                val uid = dto.user?.id ?: return@refreshCall null
                UserSession(
                    accessToken = access,
                    refreshToken = refresh,
                    userId = uid,
                    email = dto.user.email ?: fallbackEmail,
                    expiresAtEpochSeconds = (System.currentTimeMillis() / 1000L) + dto.expiresIn,
                )
            }
        },
        onSessionRefreshed = { authRepository.syncSession(it) },
        onSessionExpired = { authRepository.handleSessionExpired() },
    )

    private val supabaseRetrofit: Retrofit by lazy {
        val base = BuildConfig.SUPABASE_URL.trim().ifBlank { "https://invalid.local" }.trimEnd('/') + "/"
        Retrofit.Builder()
            .baseUrl(base)
            .client(supabaseClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }

    private val backendClient = OkHttpClient.Builder()
        .connectionPool(sharedConnectionPool)
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(45, TimeUnit.SECONDS)
        .addInterceptor(AuthInterceptor { sessionPreferences.getAccessToken() })
        .authenticator(tokenRefreshAuthenticator)
        .addInterceptor(loggingInterceptor)
        .build()

    private val backendRetrofit: Retrofit by lazy {
        val base = BuildConfig.API_BASE_URL.trim().ifBlank { "http://10.0.2.2:8000/api/v1" }.trimEnd('/') + "/"
        Retrofit.Builder()
            .baseUrl(base)
            .client(backendClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
    }

    private val supabaseAuthApi: SupabaseAuthApi by lazy {
        supabaseRetrofit.create(SupabaseAuthApi::class.java)
    }

    val cropDoctorApi: CropDoctorApi by lazy {
        backendRetrofit.create(CropDoctorApi::class.java)
    }

    val userCache = UserScopedCache()

    val authRepository: AuthRepository by lazy {
        SupabaseAuthRepository(
            authApi = supabaseAuthApi,
            prefs = sessionPreferences,
            onSessionCleared = {
                val uid = sessionPreferences.getSession()?.userId
                kotlinx.coroutines.runBlocking {
                    userCache.clearAll()
                    if (!uid.isNullOrBlank()) {
                        database.cachedProfileDao().deleteByUserId(uid)
                        database.cachedScanDao().deleteByOwner(uid)
                        database.cacheMetadataDao().deleteByOwner(uid)
                    }
                    database.diaryDao().clearSynced()
                    database.expenseDao().clearSynced()
                    database.followUpDao().clearSynced()
                }
            },
            onBeforeLogout = {
                val fcmToken = runCatching { FirebaseMessaging.getInstance().token.await() }.getOrNull()
                if (!fcmToken.isNullOrBlank()) {
                    runCatching {
                        cropDoctorApi.deactivateDeviceToken(DeviceTokenDeactivateRequest(fcmToken))
                    }
                }
            },
            onCompleteProfile = { fullName, phone, language ->
                cropDoctorApi.updateProfile(
                    ProfileUpdateRequest(
                        fullName = fullName,
                        phone = phone,
                        preferredLanguage = language,
                        district = null,
                        state = null,
                    ),
                )
            },
            checkAndroidVerified = { token ->
                runCatching {
                    cropDoctorApi.getAuthMeWithToken("Bearer $token").androidVerified
                }.getOrElse { err ->
                    if (err is java.io.IOException) throw err
                    false
                }
            },
            sendAndroidOtpCall = { email ->
                cropDoctorApi.sendAndroidOtp(AndroidSendOtpRequest(email)).isSuccessful
            },
            verifyAndroidOtpCall = { email, otp ->
                cropDoctorApi.verifyAndroidOtp(AndroidVerifyOtpRequest(email, otp))
            },
        )
    }

    val profileRepository: ProfileRepository by lazy {
        RemoteProfileRepository(
            api = cropDoctorApi,
            cache = userCache,
            userIdProvider = { sessionPreferences.getSession()?.userId ?: "anonymous" },
            cachedProfileDao = database.cachedProfileDao(),
        )
    }

    val farmRepository: FarmRepository by lazy {
        OfflineFirstFarmRepository(
            api = cropDoctorApi,
            farmDao = database.farmDao(),
            plotDao = database.plotDao(),
            cropDao = database.cropDao(),
            syncQueueDao = database.syncQueueDao(),
        )
    }

    val scanRepository: ScanRepository by lazy {
        DefaultScanRepository(
            context = context,
            api = cropDoctorApi,
            syncQueueDao = database.syncQueueDao(),
            cachedScanDao = database.cachedScanDao(),
            userIdProvider = { sessionPreferences.getSession()?.userId ?: "anonymous" },
        )
    }

    val serverHealthChecker: ServerHealthChecker by lazy {
        ServerHealthChecker(api = cropDoctorApi, networkMonitor = networkMonitor)
    }

    val phase5Repository: Phase5Repository by lazy {
        Phase5Repository(context = context, api = cropDoctorApi, db = database)
    }
}
