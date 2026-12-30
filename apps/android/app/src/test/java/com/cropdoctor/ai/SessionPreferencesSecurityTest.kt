package com.cropdoctor.ai.data.prefs

import android.content.SharedPreferences
import com.cropdoctor.ai.domain.model.UserSession
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Minimal in-memory SharedPreferences fake for JVM security unit tests. */
private class FakeSharedPreferences : SharedPreferences {
    val store = mutableMapOf<String, Any?>()

    override fun getAll(): MutableMap<String, *> = store.toMutableMap()
    override fun getString(key: String?, defValue: String?): String? =
        (store[key] as? String) ?: defValue
    override fun getStringSet(key: String?, defValues: MutableSet<String>?): MutableSet<String>? = defValues
    override fun getInt(key: String?, defValue: Int): Int = (store[key] as? Int) ?: defValue
    override fun getLong(key: String?, defValue: Long): Long = (store[key] as? Long) ?: defValue
    override fun getFloat(key: String?, defValue: Float): Float = (store[key] as? Float) ?: defValue
    override fun getBoolean(key: String?, defValue: Boolean): Boolean = (store[key] as? Boolean) ?: defValue
    override fun contains(key: String?): Boolean = store.containsKey(key)
    override fun edit(): SharedPreferences.Editor = FakeEditor(store)
    override fun registerOnSharedPreferenceChangeListener(listener: SharedPreferences.OnSharedPreferenceChangeListener?) {}
    override fun unregisterOnSharedPreferenceChangeListener(listener: SharedPreferences.OnSharedPreferenceChangeListener?) {}

    private class FakeEditor(private val target: MutableMap<String, Any?>) : SharedPreferences.Editor {
        private val pending = mutableMapOf<String, Any?>()
        private var clear = false

        override fun putString(key: String?, value: String?) = apply { if (key != null) pending[key] = value }
        override fun putStringSet(key: String?, values: MutableSet<String>?) = this
        override fun putInt(key: String?, value: Int) = apply { if (key != null) pending[key] = value }
        override fun putLong(key: String?, value: Long) = apply { if (key != null) pending[key] = value }
        override fun putFloat(key: String?, value: Float) = apply { if (key != null) pending[key] = value }
        override fun putBoolean(key: String?, value: Boolean) = apply { if (key != null) pending[key] = value }
        override fun remove(key: String?) = apply { if (key != null) pending[key] = null }
        override fun clear() = apply { clear = true }
        override fun commit(): Boolean { apply(); return true }
        override fun apply() {
            if (clear) target.clear()
            pending.forEach { (k, v) -> if (v == null) target.remove(k) else target[k] = v }
        }
    }
}

private class ReversingCipher : SessionCipher {
    override fun encrypt(plaintext: String): String = "ENC:${plaintext.reversed()}"
    override fun decrypt(ciphertext: String): String {
        require(ciphertext.startsWith("ENC:"))
        return ciphertext.removePrefix("ENC:").reversed()
    }
}

private class FailingCipher : SessionCipher {
    override fun encrypt(plaintext: String): String = throw SecurityException("Keystore unavailable")
    override fun decrypt(ciphertext: String): String = throw SecurityException("Keystore unavailable")
}

class SessionPreferencesSecurityTest {

    private val sample = UserSession(
        accessToken = "sample-access-token",
        refreshToken = "sample-refresh-token",
        userId = "user-123",
        email = "farmer@example.com",
        expiresAtEpochSeconds = 1_900_000_000L,
    )

    @Test
    fun saveAndReadEncryptsTokens() {
        val secure = FakeSharedPreferences()
        val legacy = FakeSharedPreferences()
        val prefs = SessionPreferences(secure, legacy, ReversingCipher())

        assertTrue(prefs.saveSession(sample))
        assertNotEquals(sample.accessToken, secure.getString(SessionPreferences.KEY_ACCESS_TOKEN, null))
        assertNotEquals(sample.refreshToken, secure.getString(SessionPreferences.KEY_REFRESH_TOKEN, null))
        assertEquals(sample, prefs.getSession())
    }

    @Test
    fun migratesLegacyPlaintextSessionAndClearsLegacyOnlyAfterVerification() {
        val secure = FakeSharedPreferences()
        val legacy = FakeSharedPreferences().apply {
            edit()
                .putString(SessionPreferences.KEY_ACCESS_TOKEN, sample.accessToken)
                .putString(SessionPreferences.KEY_REFRESH_TOKEN, sample.refreshToken)
                .putString(SessionPreferences.KEY_USER_ID, sample.userId)
                .putString(SessionPreferences.KEY_EMAIL, sample.email)
                .putLong(SessionPreferences.KEY_EXPIRES_AT, sample.expiresAtEpochSeconds)
                .commit()
        }
        val prefs = SessionPreferences(secure, legacy, ReversingCipher())

        val restored = prefs.getSession()
        assertEquals(sample, restored)
        assertNull(legacy.getString(SessionPreferences.KEY_ACCESS_TOKEN, null))
        assertNotNull(secure.getString(SessionPreferences.KEY_ACCESS_TOKEN, null))
    }

    @Test
    fun migrationFailurePreservesLegacySessionWithoutCrashing() {
        val secure = FakeSharedPreferences()
        val legacy = FakeSharedPreferences().apply {
            edit()
                .putString(SessionPreferences.KEY_ACCESS_TOKEN, sample.accessToken)
                .putString(SessionPreferences.KEY_REFRESH_TOKEN, sample.refreshToken)
                .putString(SessionPreferences.KEY_USER_ID, sample.userId)
                .putLong(SessionPreferences.KEY_EXPIRES_AT, sample.expiresAtEpochSeconds)
                .commit()
        }
        val prefs = SessionPreferences(secure, legacy, FailingCipher())

        assertNull(prefs.getSession())
        assertFalse(prefs.lastMigrationError.isNullOrBlank())
        // Legacy plaintext session MUST remain intact on migration failure.
        assertEquals(sample.accessToken, legacy.getString(SessionPreferences.KEY_ACCESS_TOKEN, null))
    }

    @Test
    fun clearSessionWipesBothEncryptedAndLegacyStores() {
        val secure = FakeSharedPreferences()
        val legacy = FakeSharedPreferences().apply {
            edit().putString(SessionPreferences.KEY_ACCESS_TOKEN, "old").commit()
        }
        val prefs = SessionPreferences(secure, legacy, ReversingCipher())
        prefs.saveSession(sample)
        prefs.clearSession()

        assertNull(prefs.getSession())
        assertTrue(secure.store.isEmpty())
        assertTrue(legacy.store.isEmpty())
    }
}
