package com.cropdoctor.ai.core.network

import android.content.SharedPreferences
import com.cropdoctor.ai.data.prefs.SessionCipher
import com.cropdoctor.ai.data.prefs.SessionPreferences
import com.cropdoctor.ai.domain.model.UserSession
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Protocol
import okhttp3.Request
import okhttp3.Response
import okhttp3.ResponseBody.Companion.toResponseBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.concurrent.atomic.AtomicInteger

private class MemPrefs : SharedPreferences {
    private val map = mutableMapOf<String, Any?>()
    override fun getAll(): MutableMap<String, *> = map.toMutableMap()
    override fun getString(key: String?, defValue: String?): String? = (map[key] as? String) ?: defValue
    override fun getStringSet(key: String?, defValues: MutableSet<String>?): MutableSet<String>? = defValues
    override fun getInt(key: String?, defValue: Int): Int = (map[key] as? Int) ?: defValue
    override fun getLong(key: String?, defValue: Long): Long = (map[key] as? Long) ?: defValue
    override fun getFloat(key: String?, defValue: Float): Float = (map[key] as? Float) ?: defValue
    override fun getBoolean(key: String?, defValue: Boolean): Boolean = (map[key] as? Boolean) ?: defValue
    override fun contains(key: String?): Boolean = map.containsKey(key)
    override fun edit(): SharedPreferences.Editor = object : SharedPreferences.Editor {
        private val pending = mutableMapOf<String, Any?>()
        private var cleared = false
        override fun putString(k: String?, v: String?) = apply { if (k != null) pending[k] = v }
        override fun putStringSet(k: String?, v: MutableSet<String>?) = this
        override fun putInt(k: String?, v: Int) = apply { if (k != null) pending[k] = v }
        override fun putLong(k: String?, v: Long) = apply { if (k != null) pending[k] = v }
        override fun putFloat(k: String?, v: Float) = apply { if (k != null) pending[k] = v }
        override fun putBoolean(k: String?, v: Boolean) = apply { if (k != null) pending[k] = v }
        override fun remove(k: String?) = apply { if (k != null) pending[k] = null }
        override fun clear() = apply { cleared = true }
        override fun commit(): Boolean { apply(); return true }
        override fun apply() {
            if (cleared) map.clear()
            pending.forEach { (k, v) -> if (v == null) map.remove(k) else map[k] = v }
        }
    }
    override fun registerOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}
    override fun unregisterOnSharedPreferenceChangeListener(l: SharedPreferences.OnSharedPreferenceChangeListener?) {}
}

private object NoOpCipher : SessionCipher {
    override fun encrypt(plaintext: String): String = "E:$plaintext"
    override fun decrypt(ciphertext: String): String = ciphertext.removePrefix("E:")
}

class TokenRefreshAuthenticatorTest {

    private fun response401(token: String, prior: Response? = null, includeBody: Boolean = true): Response {
        val req = Request.Builder()
            .url("https://api.example.com/api/v1/farms")
            .header("Authorization", "Bearer $token")
            .build()
        return Response.Builder()
            .request(req)
            .protocol(Protocol.HTTP_1_1)
            .code(401)
            .message("Unauthorized")
            .apply {
                if (includeBody) body("{}".toResponseBody("application/json".toMediaType()))
            }
            .priorResponse(prior)
            .build()
    }

    @Test
    fun refreshesTokenAndRetriesOriginalRequest() {
        val prefs = SessionPreferences(MemPrefs(), MemPrefs(), NoOpCipher)
        prefs.saveSession(UserSession("old-token", "r1", "u1", "f@example.com", 100))
        val refreshCount = AtomicInteger(0)

        val auth = TokenRefreshAuthenticator(
            sessionPrefs = prefs,
            refreshCall = { _, _ ->
                refreshCount.incrementAndGet()
                UserSession("new-token", "r2", "u1", "f@example.com", 99999)
            },
            onSessionExpired = { error("Should not expire") },
        )

        val retried = auth.authenticate(null, response401("old-token"))
        assertNotNull(retried)
        assertEquals("Bearer new-token", retried?.header("Authorization"))
        assertEquals(1, refreshCount.get())
    }

    @Test
    fun permanentFailureTriggersExpiryCallback() {
        val prefs = SessionPreferences(MemPrefs(), MemPrefs(), NoOpCipher)
        prefs.saveSession(UserSession("old-token", "bad-refresh", "u1", null, 100))
        var expired = false

        val auth = TokenRefreshAuthenticator(
            sessionPrefs = prefs,
            refreshCall = { _, _ -> null },
            onSessionExpired = { expired = true },
        )

        assertNull(auth.authenticate(null, response401("old-token")))
        assertTrue(expired)
    }

    @Test
    fun stopsAfterSecondAttemptToPreventLoop() {
        val prefs = SessionPreferences(MemPrefs(), MemPrefs(), NoOpCipher)
        prefs.saveSession(UserSession("old-token", "r1", "u1", null, 100))
        val refreshCount = AtomicInteger(0)

        val auth = TokenRefreshAuthenticator(
            sessionPrefs = prefs,
            refreshCall = { _, _ ->
                refreshCount.incrementAndGet()
                UserSession("new-token", "r2", "u1", null, 99999)
            },
            onSessionExpired = {},
        )

        val first = response401("old-token", includeBody = false)
        val second = response401("new-token", prior = first)
        assertNull(auth.authenticate(null, second))
        assertEquals(0, refreshCount.get())
    }

    @Test
    fun skipsRefreshWhenAnotherThreadAlreadyUpdatedToken() {
        val prefs = SessionPreferences(MemPrefs(), MemPrefs(), NoOpCipher)
        prefs.saveSession(UserSession("fresh-token", "r2", "u1", null, 99999))
        val refreshCount = AtomicInteger(0)

        val auth = TokenRefreshAuthenticator(
            sessionPrefs = prefs,
            refreshCall = { _, _ ->
                refreshCount.incrementAndGet()
                null
            },
            onSessionExpired = { error("Should not expire") },
        )

        val retried = auth.authenticate(null, response401("stale-token"))
        assertNotNull(retried)
        assertEquals("Bearer fresh-token", retried?.header("Authorization"))
        assertEquals(0, refreshCount.get())
    }
}
