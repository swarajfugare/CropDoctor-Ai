package com.cropdoctor.ai.data.prefs

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.cropdoctor.ai.domain.model.UserSession
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Abstraction for session encryption so JVM tests can inject a software cipher. */
interface SessionCipher {
    fun encrypt(plaintext: String): String
    fun decrypt(ciphertext: String): String
}

/** Android Keystore-backed AES-256-GCM cipher. No hardcoded keys; never logs tokens. */
class AndroidKeystoreSessionCipher(
    private val keyAlias: String = KEY_ALIAS,
) : SessionCipher {

    private fun getOrCreateKey(): SecretKey {
        val keyStore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = keyStore.getKey(keyAlias, null) as? SecretKey
        if (existing != null) return existing

        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()

        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE).run {
            init(spec)
            generateKey()
        }
    }

    override fun encrypt(plaintext: String): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val iv = cipher.iv
        val encrypted = cipher.doFinal(plaintext.toByteArray(Charsets.UTF_8))
        val combined = ByteArray(iv.size + encrypted.size)
        System.arraycopy(iv, 0, combined, 0, iv.size)
        System.arraycopy(encrypted, 0, combined, iv.size, encrypted.size)
        return Base64.encodeToString(combined, Base64.NO_WRAP)
    }

    override fun decrypt(ciphertext: String): String {
        val combined = Base64.decode(ciphertext, Base64.NO_WRAP)
        require(combined.size > GCM_IV_LENGTH) { "Invalid encrypted session payload" }
        val iv = combined.copyOfRange(0, GCM_IV_LENGTH)
        val encrypted = combined.copyOfRange(GCM_IV_LENGTH, combined.size)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(GCM_TAG_BITS, iv))
        return String(cipher.doFinal(encrypted), Charsets.UTF_8)
    }

    companion object {
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "cropdoctor_session_aes256_gcm"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val GCM_IV_LENGTH = 12
        private const val GCM_TAG_BITS = 128
    }
}

/**
 * Encrypted session storage backed by Android Keystore AES-256-GCM.
 *
 * Includes safe migration from legacy plaintext SharedPreferences:
 *  1. Detects legacy plaintext session only when encrypted store is empty.
 *  2. Encrypts and persists into secure store synchronously (commit).
 *  3. Verifies round-trip decryption matches the legacy session.
 *  4. Only then removes legacy plaintext keys.
 *  If migration fails, legacy plaintext data is NOT deleted and no crash occurs.
 */
class SessionPreferences(
    private val securePrefs: SharedPreferences,
    private val legacyPrefs: SharedPreferences,
    private val cipher: SessionCipher,
) {
    constructor(context: Context) : this(
        securePrefs = context.getSharedPreferences(SECURE_PREFS_NAME, Context.MODE_PRIVATE),
        legacyPrefs = context.getSharedPreferences(LEGACY_PREFS_NAME, Context.MODE_PRIVATE),
        cipher = AndroidKeystoreSessionCipher(),
    )

    @Volatile
    var lastMigrationError: String? = null
        private set

    fun saveSession(session: UserSession): Boolean {
        return try {
            val encAccess = cipher.encrypt(session.accessToken)
            val encRefresh = cipher.encrypt(session.refreshToken)
            val encUserId = cipher.encrypt(session.userId)
            val encEmail = session.email?.let { cipher.encrypt(it) }

            val ok = securePrefs.edit()
                .putString(KEY_ACCESS_TOKEN, encAccess)
                .putString(KEY_REFRESH_TOKEN, encRefresh)
                .putString(KEY_USER_ID, encUserId)
                .putString(KEY_EMAIL, encEmail)
                .putLong(KEY_EXPIRES_AT, session.expiresAtEpochSeconds)
                .commit()
            if (ok) lastMigrationError = null
            ok
        } catch (_: Throwable) {
            lastMigrationError = "Failed to encrypt session"
            false
        }
    }

    fun getSession(): UserSession? {
        readSecureSession()?.let { return it }
        return migrateLegacySessionIfPresent()
    }

    fun getAccessToken(): String? = getSession()?.accessToken

    fun clearSession() {
        securePrefs.edit().clear().commit()
        legacyPrefs.edit().clear().commit()
        lastMigrationError = null
    }

    private fun readSecureSession(): UserSession? {
        val encAccess = securePrefs.getString(KEY_ACCESS_TOKEN, null) ?: return null
        val encRefresh = securePrefs.getString(KEY_REFRESH_TOKEN, null) ?: return null
        val encUserId = securePrefs.getString(KEY_USER_ID, null) ?: return null
        val encEmail = securePrefs.getString(KEY_EMAIL, null)
        val expiresAt = securePrefs.getLong(KEY_EXPIRES_AT, 0L)
        return runCatching {
            UserSession(
                accessToken = cipher.decrypt(encAccess),
                refreshToken = cipher.decrypt(encRefresh),
                userId = cipher.decrypt(encUserId),
                email = encEmail?.let { cipher.decrypt(it) },
                expiresAtEpochSeconds = expiresAt,
            )
        }.getOrNull()
    }

    private fun migrateLegacySessionIfPresent(): UserSession? {
        val access = legacyPrefs.getString(KEY_ACCESS_TOKEN, null) ?: return null
        val refresh = legacyPrefs.getString(KEY_REFRESH_TOKEN, null) ?: return null
        val userId = legacyPrefs.getString(KEY_USER_ID, null) ?: return null
        val email = legacyPrefs.getString(KEY_EMAIL, null)
        val expiresAt = legacyPrefs.getLong(KEY_EXPIRES_AT, 0L)

        val legacy = UserSession(
            accessToken = access,
            refreshToken = refresh,
            userId = userId,
            email = email,
            expiresAtEpochSeconds = expiresAt,
        )

        val saved = saveSession(legacy)
        if (!saved) {
            // Preserve legacy plaintext session when encryption fails.
            return null
        }

        val verified = readSecureSession()
        if (verified != legacy) {
            // Verification failed — leave legacy intact and do not trust partial write.
            lastMigrationError = "Encrypted session verification failed"
            return null
        }

        // Round-trip verified: safe to remove legacy plaintext session.
        legacyPrefs.edit().clear().commit()
        lastMigrationError = null
        return verified
    }

    data class PendingSignup(
        val email: String,
        val fullName: String,
        val phone: String,
        val preferredLanguage: String,
    )

    fun savePendingSignup(pending: PendingSignup) {
        securePrefs.edit()
            .putString(KEY_PENDING_EMAIL, cipher.encrypt(pending.email))
            .putString(KEY_PENDING_NAME, cipher.encrypt(pending.fullName))
            .putString(KEY_PENDING_PHONE, cipher.encrypt(pending.phone))
            .putString(KEY_PENDING_LANG, pending.preferredLanguage)
            .apply()
    }

    fun getPendingSignup(): PendingSignup? {
        val encEmail = securePrefs.getString(KEY_PENDING_EMAIL, null) ?: return null
        val encName = securePrefs.getString(KEY_PENDING_NAME, null) ?: return null
        val encPhone = securePrefs.getString(KEY_PENDING_PHONE, null) ?: return null
        val lang = securePrefs.getString(KEY_PENDING_LANG, "mr") ?: "mr"
        return runCatching {
            PendingSignup(
                email = cipher.decrypt(encEmail),
                fullName = cipher.decrypt(encName),
                phone = cipher.decrypt(encPhone),
                preferredLanguage = lang,
            )
        }.getOrNull()
    }

    fun clearPendingSignup() {
        securePrefs.edit()
            .remove(KEY_PENDING_EMAIL)
            .remove(KEY_PENDING_NAME)
            .remove(KEY_PENDING_PHONE)
            .remove(KEY_PENDING_LANG)
            .apply()
    }

    companion object {
        const val SECURE_PREFS_NAME = "cropdoctor_session_secure_prefs"
        const val LEGACY_PREFS_NAME = "cropdoctor_session_prefs"
        internal const val KEY_ACCESS_TOKEN = "access_token"
        internal const val KEY_REFRESH_TOKEN = "refresh_token"
        internal const val KEY_USER_ID = "user_id"
        internal const val KEY_EMAIL = "email"
        internal const val KEY_EXPIRES_AT = "expires_at"
        internal const val KEY_PENDING_EMAIL = "pending_signup_email"
        internal const val KEY_PENDING_NAME = "pending_signup_name"
        internal const val KEY_PENDING_PHONE = "pending_signup_phone"
        internal const val KEY_PENDING_LANG = "pending_signup_lang"
    }
}
