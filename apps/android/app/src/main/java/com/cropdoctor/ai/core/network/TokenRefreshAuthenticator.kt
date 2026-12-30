package com.cropdoctor.ai.core.network

import com.cropdoctor.ai.data.prefs.SessionPreferences
import com.cropdoctor.ai.domain.model.UserSession
import okhttp3.Authenticator
import okhttp3.Request
import okhttp3.Response
import okhttp3.Route

/**
 * Thread-safe OkHttp Authenticator for Supabase JWT refresh.
 *
 * Guarantees:
 * - Serializes concurrent 401 refresh calls via a single lock.
 * - Prevents infinite retry loops (stops once responseCount >= 2).
 * - If another thread already refreshed the token while waiting on the lock,
 *   retries immediately with the updated token without making another refresh call.
 * - Never invokes refresh recursively through the same OkHttpClient.
 * - On permanent refresh failure, notifies [onSessionExpired] without touching Room data.
 */
class TokenRefreshAuthenticator(
    private val sessionPrefs: SessionPreferences,
    private val refreshCall: (refreshToken: String, fallbackEmail: String?) -> UserSession?,
    private val onSessionRefreshed: (UserSession) -> Unit = {},
    private val onSessionExpired: () -> Unit,
) : Authenticator {

    private val lock = Any()

    override fun authenticate(route: Route?, response: Response): Request? {
        if (responseCount(response) >= 2) {
            return null
        }

        val failedToken = response.request.header("Authorization")
            ?.removePrefix("Bearer ")
            ?.trim()
            .orEmpty()

        synchronized(lock) {
            val current = sessionPrefs.getSession() ?: return null

            // Another thread already refreshed the session while we waited.
            if (current.accessToken.isNotBlank() && current.accessToken != failedToken) {
                return response.request.newBuilder()
                    .header("Authorization", "Bearer ${current.accessToken}")
                    .build()
            }

            val refreshed = runCatching {
                refreshCall(current.refreshToken, current.email)
            }.getOrNull()

            if (refreshed != null && refreshed.accessToken.isNotBlank()) {
                sessionPrefs.saveSession(refreshed)
                onSessionRefreshed(refreshed)
                return response.request.newBuilder()
                    .header("Authorization", "Bearer ${refreshed.accessToken}")
                    .build()
            }

            // Permanent failure: clear session only (never touch Room DB / unsynced data).
            onSessionExpired()
            return null
        }
    }

    private fun responseCount(response: Response): Int {
        var count = 1
        var prior = response.priorResponse
        while (prior != null) {
            count++
            prior = prior.priorResponse
        }
        return count
    }
}
