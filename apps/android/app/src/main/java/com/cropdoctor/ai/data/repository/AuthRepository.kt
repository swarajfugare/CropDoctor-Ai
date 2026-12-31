package com.cropdoctor.ai.data.repository

import com.cropdoctor.ai.BuildConfig
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.prefs.SessionPreferences
import com.cropdoctor.ai.data.remote.AndroidDirectAuthResponse
import com.cropdoctor.ai.data.remote.AndroidDirectSignupRequest
import com.cropdoctor.ai.data.remote.SupabaseAuthApi
import com.cropdoctor.ai.data.remote.SupabaseRecoverRequest
import com.cropdoctor.ai.data.remote.SupabaseRefreshRequest
import com.cropdoctor.ai.data.remote.SupabaseResendRequest
import com.cropdoctor.ai.data.remote.SupabaseSignInRequest
import com.cropdoctor.ai.data.remote.SupabaseSignUpRequest
import com.cropdoctor.ai.data.remote.SupabaseTokenResponse
import com.cropdoctor.ai.data.remote.SupabaseUpdatePasswordRequest
import com.cropdoctor.ai.data.remote.SupabaseVerifyOtpRequest
import com.cropdoctor.ai.domain.model.UserSession
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

interface AuthRepository {
    val session: StateFlow<UserSession?>
    fun isConfigured(): Boolean
    suspend fun restoreSession(): UserSession?
    suspend fun signIn(email: String, password: String): ApiResult<UserSession>
    suspend fun register(
        fullName: String,
        email: String,
        phone: String,
        password: String,
        preferredLanguage: String = "mr",
    ): ApiResult<Boolean>
    suspend fun verifySignupOtp(email: String, otp: String): ApiResult<UserSession>
    fun getPendingSignup(): SessionPreferences.PendingSignup?
    fun clearPendingSignup()
    suspend fun resendConfirmation(email: String): ApiResult<Unit>
    suspend fun sendPasswordReset(email: String): ApiResult<Unit>
    suspend fun updatePassword(newPassword: String): ApiResult<Unit>
    suspend fun logout()
    fun handleSessionExpired()
    fun syncSession(session: UserSession)
}

class SupabaseAuthRepository(
    private val authApi: SupabaseAuthApi,
    private val prefs: SessionPreferences,
    private val supabaseUrl: String = BuildConfig.SUPABASE_URL,
    private val supabaseAnonKey: String = BuildConfig.SUPABASE_ANON_KEY,
    private val onSessionCleared: () -> Unit = {},
    private val onCompleteProfile: suspend (fullName: String, phone: String, language: String) -> Unit = { _, _, _ -> },
    private val onBeforeLogout: suspend () -> Unit = {},
    private val directSignupCall: (suspend (AndroidDirectSignupRequest) -> AndroidDirectAuthResponse)? = null,
) : AuthRepository {

    private val _session = MutableStateFlow(prefs.getSession())
    override val session: StateFlow<UserSession?> = _session.asStateFlow()

    override fun isConfigured(): Boolean =
        supabaseUrl.isNotBlank() && supabaseAnonKey.isNotBlank()

    override suspend fun restoreSession(): UserSession? {
        val current = prefs.getSession() ?: return null
        if (!current.isExpired()) {
            _session.value = current
            return current
        }
        if (!isConfigured()) {
            handleSessionExpired()
            return null
        }
        return try {
            val refreshed = authApi.refreshSession(
                apiKey = supabaseAnonKey,
                body = SupabaseRefreshRequest(current.refreshToken),
            )
            val newSession = refreshed.toSession(fallbackEmail = current.email)
            if (newSession != null) {
                prefs.saveSession(newSession)
                _session.value = newSession
                newSession
            } else {
                handleSessionExpired()
                null
            }
        } catch (_: java.io.IOException) {
            _session.value = current
            current
        } catch (_: Throwable) {
            handleSessionExpired()
            null
        }
    }

    override suspend fun signIn(email: String, password: String): ApiResult<UserSession> {
        if (!isConfigured()) {
            return ApiResult.Error("Supabase Auth is not configured in local.properties.")
        }
        val cleanEmail = Validators.normalizeEmail(email)
        return try {
            val resp = authApi.signInWithPassword(
                apiKey = supabaseAnonKey,
                body = SupabaseSignInRequest(cleanEmail, password),
            )
            val userSession = resp.toSession(fallbackEmail = cleanEmail)
                ?: return ApiResult.Error("Authentication response missing session tokens.")
            prefs.saveSession(userSession)
            _session.value = userSession
            ApiResult.Success(userSession)
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun register(
        fullName: String,
        email: String,
        phone: String,
        password: String,
        preferredLanguage: String,
    ): ApiResult<Boolean> {
        if (!isConfigured()) {
            return ApiResult.Error("Supabase Auth is not configured in local.properties.")
        }
        val normalizedPhone = Validators.normalizeMobileNumber(phone)
            ?: return ApiResult.Error("Enter a valid 10-digit mobile number.")
        val cleanEmail = Validators.normalizeEmail(email)
        val cleanName = fullName.trim()
        val cleanLang = if (preferredLanguage in setOf("en", "hi", "mr")) preferredLanguage else "mr"

        return try {
            if (directSignupCall != null) {
                val res = directSignupCall.invoke(
                    AndroidDirectSignupRequest(
                        fullName = cleanName,
                        email = cleanEmail,
                        mobileNumber = normalizedPhone,
                        password = password,
                        preferredLanguage = cleanLang,
                    ),
                )
                val access = res.accessToken
                val refresh = res.refreshToken
                val uid = res.userId
                if (!access.isNullOrBlank() && !refresh.isNullOrBlank() && !uid.isNullOrBlank()) {
                    val createdSession = UserSession(
                        accessToken = access,
                        refreshToken = refresh,
                        userId = uid,
                        email = res.email ?: cleanEmail,
                        expiresAtEpochSeconds = (System.currentTimeMillis() / 1000L) + res.expiresIn,
                    )
                    prefs.saveSession(createdSession)
                    _session.value = createdSession
                    prefs.clearPendingSignup()
                    return ApiResult.Success(true)
                }
            }
            val resp = authApi.signUp(
                apiKey = supabaseAnonKey,
                body = SupabaseSignUpRequest(
                    email = cleanEmail,
                    password = password,
                    data = mapOf(
                        "full_name" to cleanName,
                        "phone" to normalizedPhone,
                        "preferred_language" to cleanLang,
                    ),
                ),
            )
            val identities = resp.identities ?: resp.user?.identities
            if (identities != null && identities.isEmpty()) {
                return ApiResult.Error(
                    "An account may already exist for this email. Please sign in or recover your account.",
                )
            }
            val createdSession = resp.toSession(fallbackEmail = cleanEmail)
                ?: return ApiResult.Error("Account created. Please sign in with your email and password.")
            prefs.saveSession(createdSession)
            _session.value = createdSession
            runCatching { onCompleteProfile(cleanName, normalizedPhone, cleanLang) }
            prefs.clearPendingSignup()
            ApiResult.Success(true)
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun verifySignupOtp(email: String, otp: String): ApiResult<UserSession> {
        if (!isConfigured()) {
            return ApiResult.Error("Supabase Auth is not configured in local.properties.")
        }
        val cleanEmail = Validators.normalizeEmail(email)
        val cleanOtp = otp.trim()
        return try {
            val resp = authApi.verifyOtp(
                apiKey = supabaseAnonKey,
                body = SupabaseVerifyOtpRequest(
                    type = "signup",
                    email = cleanEmail,
                    token = cleanOtp,
                ),
            )
            val userSession = resp.toSession(fallbackEmail = cleanEmail)
                ?: return ApiResult.Error("Verification succeeded but session tokens were missing. Please log in.")
            prefs.saveSession(userSession)
            _session.value = userSession

            val pending = prefs.getPendingSignup()
            if (pending != null && pending.email.equals(cleanEmail, ignoreCase = true)) {
                runCatching {
                    onCompleteProfile(pending.fullName, pending.phone, pending.preferredLanguage)
                }
            }
            prefs.clearPendingSignup()
            ApiResult.Success(userSession)
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override fun getPendingSignup(): SessionPreferences.PendingSignup? = prefs.getPendingSignup()

    override fun clearPendingSignup() {
        prefs.clearPendingSignup()
    }

    override suspend fun resendConfirmation(email: String): ApiResult<Unit> {
        if (!isConfigured()) {
            return ApiResult.Error("Supabase Auth is not configured in local.properties.")
        }
        val cleanEmail = Validators.normalizeEmail(email)
        return try {
            val response = authApi.resendConfirmation(
                apiKey = supabaseAnonKey,
                body = SupabaseResendRequest(type = "signup", email = cleanEmail),
            )
            if (response.isSuccessful) ApiResult.Success(Unit)
            else if (response.code() == 429) ApiResult.Error("Too many email requests. Please wait a few minutes and try again.", 429)
            else ApiResult.Error("Unable to resend confirmation email (${response.code()}).", response.code())
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun sendPasswordReset(email: String): ApiResult<Unit> {
        if (!isConfigured()) {
            return ApiResult.Error("Supabase Auth is not configured in local.properties.")
        }
        return try {
            val response = authApi.sendPasswordRecovery(
                apiKey = supabaseAnonKey,
                body = SupabaseRecoverRequest(email.trim()),
            )
            if (response.isSuccessful) ApiResult.Success(Unit)
            else ApiResult.Error("Unable to send reset email (${response.code()}).", response.code())
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun updatePassword(newPassword: String): ApiResult<Unit> {
        val current = _session.value ?: return ApiResult.Error("Not signed in.", isUnauthorized = true)
        return try {
            authApi.updatePassword(
                apiKey = supabaseAnonKey,
                bearerToken = "Bearer ${current.accessToken}",
                body = SupabaseUpdatePasswordRequest(newPassword),
            )
            ApiResult.Success(Unit)
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun logout() {
        val current = _session.value
        if (current != null && isConfigured()) {
            runCatching { onBeforeLogout() }
            runCatching {
                authApi.logout(supabaseAnonKey, "Bearer ${current.accessToken}")
            }
        }
        prefs.clearPendingSignup()
        prefs.clearSession()
        onSessionCleared()
        _session.value = null
    }

    override fun handleSessionExpired() {
        prefs.clearSession()
        onSessionCleared()
        _session.value = null
    }

    override fun syncSession(session: UserSession) {
        _session.value = session
    }

    private fun SupabaseTokenResponse.toSession(fallbackEmail: String?): UserSession? {
        val access = accessToken ?: return null
        val refresh = refreshToken ?: return null
        val uid = user?.id ?: return null
        val expiresAt = (System.currentTimeMillis() / 1000L) + expiresIn
        return UserSession(
            accessToken = access,
            refreshToken = refresh,
            userId = uid,
            email = user.email ?: fallbackEmail,
            expiresAtEpochSeconds = expiresAt,
        )
    }
}
