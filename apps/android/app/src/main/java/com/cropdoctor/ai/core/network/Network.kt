package com.cropdoctor.ai.core.network

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.google.gson.Gson
import com.google.gson.JsonObject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import okhttp3.Interceptor
import okhttp3.Response
import retrofit2.HttpException
import java.io.IOException

enum class BackendConnectionState {
    CHECKING,
    NO_INTERNET,
    CONNECTED,
    BACKEND_UNREACHABLE,
    BACKEND_UNHEALTHY,
}

data class BackendHealthStatus(
    val state: BackendConnectionState = BackendConnectionState.CHECKING,
    val aiModelReady: Boolean = false,
    val modelVersion: String? = null,
    val detail: String? = null,
)

class ServerHealthChecker(
    private val api: CropDoctorApi,
    private val networkMonitor: NetworkMonitor,
) {
    private val _status = MutableStateFlow(BackendHealthStatus())
    val status: StateFlow<BackendHealthStatus> = _status.asStateFlow()

    suspend fun checkHealth(): BackendHealthStatus {
        if (!networkMonitor.isOnline.value) {
            return BackendHealthStatus(
                state = BackendConnectionState.NO_INTERNET,
                detail = "No internet connection",
            ).also { _status.value = it }
        }
        return try {
            val health = api.getHealth()
            if (health.status == "ok") {
                BackendHealthStatus(
                    state = BackendConnectionState.CONNECTED,
                    aiModelReady = health.aiModel == "ready",
                    modelVersion = health.modelVersion,
                    detail = "Connected",
                )
            } else {
                BackendHealthStatus(
                    state = BackendConnectionState.BACKEND_UNHEALTHY,
                    detail = "Backend reported unhealthy status",
                )
            }
        } catch (e: HttpException) {
            BackendHealthStatus(
                state = BackendConnectionState.BACKEND_UNHEALTHY,
                detail = "Backend HTTP ${e.code()}",
            )
        } catch (e: IOException) {
            BackendHealthStatus(
                state = BackendConnectionState.BACKEND_UNREACHABLE,
                detail = "Backend unreachable",
            )
        } catch (_: Throwable) {
            BackendHealthStatus(
                state = BackendConnectionState.BACKEND_UNHEALTHY,
                detail = "Invalid health response",
            )
        }.also { _status.value = it }
    }
}

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(
        val message: String,
        val statusCode: Int? = null,
        val isUnauthorized: Boolean = false,
        val isNetworkError: Boolean = false,
        val retryAfterSeconds: Int? = null,
    ) : ApiResult<Nothing>()
}

class AuthInterceptor(
    private val tokenProvider: () -> String?,
) : Interceptor {
    override fun intercept(chain: Interceptor.Chain): Response {
        val original = chain.request()
        val token = tokenProvider()
        val request = if (!token.isNullOrBlank()) {
            original.newBuilder()
                .header("Authorization", "Bearer $token")
                .build()
        } else {
            original
        }
        return chain.proceed(request)
    }
}

class NetworkMonitor(context: Context) {
    private val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    private val _isOnline = MutableStateFlow(checkCurrentConnectivity())
    val isOnline: StateFlow<Boolean> = _isOnline.asStateFlow()

    init {
        val request = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        runCatching {
            cm.registerNetworkCallback(
                request,
                object : ConnectivityManager.NetworkCallback() {
                    override fun onAvailable(network: Network) {
                        _isOnline.value = true
                    }

                    override fun onLost(network: Network) {
                        _isOnline.value = checkCurrentConnectivity()
                    }
                },
            )
        }
    }

    private fun checkCurrentConnectivity(): Boolean {
        val active = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(active) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
    }
}

object ErrorParser {
    private val gson = Gson()

    fun fromThrowable(throwable: Throwable): ApiResult.Error = when (throwable) {
        is HttpException -> {
            val code = throwable.code()
            val retryAfter = throwable.response()?.headers()?.get("Retry-After")?.toIntOrNull()
            val raw = runCatching { throwable.response()?.errorBody()?.string() }.getOrNull()
            val parsedMsg = extractMessage(raw)?.takeIf {
                !it.contains("HTTP ", ignoreCase = true) && !it.contains("Exception", ignoreCase = true)
            }
            val message = when {
                code == 429 -> parsedMsg ?: if (retryAfter != null) {
                    "Too many requests. Please retry in ${retryAfter}s."
                } else {
                    "Too many requests right now. Please try again in a moment."
                }
                code >= 500 -> "Service is temporarily unavailable. Please try again."
                else -> parsedMsg ?: "Unable to complete request. Please try again."
            }
            ApiResult.Error(
                message = message,
                statusCode = code,
                isUnauthorized = code == 401,
                retryAfterSeconds = retryAfter,
            )
        }
        is java.net.SocketTimeoutException -> ApiResult.Error(
            message = "The server is taking longer than expected. Please try again.",
            isNetworkError = true,
        )
        is IOException -> ApiResult.Error(
            message = "Cannot reach server. Check internet connection and try again.",
            isNetworkError = true,
        )
        else -> ApiResult.Error(message = "Something went wrong. Please try again.")
    }

    fun extractMessage(rawJson: String?): String? {
        if (rawJson.isNullOrBlank()) return null
        return runCatching {
            val obj = gson.fromJson(rawJson, JsonObject::class.java)
            when {
                obj.has("error") && obj.get("error").isJsonObject ->
                    obj.getAsJsonObject("error").get("message")?.asString
                obj.has("error_description") -> obj.get("error_description")?.asString
                obj.has("msg") -> obj.get("msg")?.asString
                obj.has("message") -> obj.get("message")?.asString
                obj.has("detail") && obj.get("detail").isJsonPrimitive ->
                    obj.get("detail")?.asString
                else -> null
            }
        }.getOrNull()
    }
}
