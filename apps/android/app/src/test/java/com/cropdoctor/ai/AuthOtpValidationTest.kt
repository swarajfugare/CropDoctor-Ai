package com.cropdoctor.ai

import com.cropdoctor.ai.authentication.AuthViewModel
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.prefs.SessionPreferences
import com.cropdoctor.ai.data.remote.SupabaseTokenResponse
import com.cropdoctor.ai.data.repository.AuthRepository
import com.cropdoctor.ai.domain.model.UserSession
import com.google.gson.Gson
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

private class FakeOtpAuthRepository : AuthRepository {
    private val _session = MutableStateFlow<UserSession?>(null)
    override val session: StateFlow<UserSession?> = _session
    var pending: SessionPreferences.PendingSignup? = null
    var failOtp = false

    override fun isConfigured(): Boolean = true
    override suspend fun restoreSession(): UserSession? = null
    override suspend fun signIn(email: String, password: String): ApiResult<UserSession> =
        ApiResult.Error("Email not confirmed")

    override suspend fun register(
        fullName: String,
        email: String,
        phone: String,
        password: String,
        preferredLanguage: String,
    ): ApiResult<Boolean> {
        val norm = Validators.normalizeMobileNumber(phone) ?: return ApiResult.Error("Invalid phone")
        pending = SessionPreferences.PendingSignup(email.trim(), fullName.trim(), norm, preferredLanguage)
        return ApiResult.Success(false)
    }

    override suspend fun verifySignupOtp(email: String, otp: String): ApiResult<UserSession> {
        if (failOtp || otp != "123456") {
            return ApiResult.Error("Token has expired or is invalid")
        }
        val sess = UserSession("access", "refresh", "user-1", email.trim(), 9999999999L)
        _session.value = sess
        pending = null
        return ApiResult.Success(sess)
    }

    override fun getPendingSignup(): SessionPreferences.PendingSignup? = pending
    override fun clearPendingSignup() {
        pending = null
    }

    override suspend fun resendConfirmation(email: String): ApiResult<Unit> = ApiResult.Success(Unit)
    override suspend fun sendPasswordReset(email: String): ApiResult<Unit> = ApiResult.Success(Unit)
    override suspend fun updatePassword(newPassword: String): ApiResult<Unit> = ApiResult.Success(Unit)
    override suspend fun logout() {
        _session.value = null
    }

    override fun handleSessionExpired() {
        _session.value = null
    }

    override fun syncSession(session: UserSession) {
        _session.value = session
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class AuthOtpValidationTest {
    private val dispatcher = StandardTestDispatcher()

    @Before
    fun setup() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun mobileNormalizationAndValidation() {
        assertEquals("+919876543210", Validators.normalizeMobileNumber("9876543210"))
        assertEquals("+919876543210", Validators.normalizeMobileNumber("09876543210"))
        assertEquals("+919876543210", Validators.normalizeMobileNumber("+91 98765-43210"))
        assertEquals("+919876543210", Validators.normalizeMobileNumber("919876543210"))
        assertNull(Validators.normalizeMobileNumber(""))
        assertNull(Validators.normalizeMobileNumber("1234567890"))
        assertNull(Validators.normalizeMobileNumber("98765"))
        assertTrue(Validators.isValidMobileNumber("9876543210"))
        assertFalse(Validators.isValidMobileNumber("12345"))
    }

    @Test
    fun otpValidationAcceptsExactlySixDigitsOnly() {
        assertTrue(Validators.isValidOtp("123456"))
        assertFalse(Validators.isValidOtp("12345"))
        assertFalse(Validators.isValidOtp("1234567"))
        assertFalse(Validators.isValidOtp("12345678"))
        assertFalse(Validators.isValidOtp("12ab56"))
        assertEquals("ramesh@example.com", Validators.normalizeEmail("  Ramesh@Example.COM "))
    }

    @Test
    fun registerBlocksMissingMobileAndCompletesOnlyAfterOtpVerification() = runTest {
        val repo = FakeOtpAuthRepository()
        val vm = AuthViewModel(repo)

        // Missing mobile number blocks signup
        vm.register("Ramesh Patil", "ramesh@example.com", "", "secret123", "secret123", "mr")
        advanceUntilIdle()
        assertNull(vm.uiState.value.confirmationPendingEmail)
        assertNotNull(vm.uiState.value.errorMessage)

        // Valid signup moves to pending OTP screen with NO authenticated session yet
        vm.register("Ramesh Patil", "ramesh@example.com", "9876543210", "secret123", "secret123", "mr")
        advanceUntilIdle()
        assertEquals("ramesh@example.com", vm.uiState.value.confirmationPendingEmail)
        assertNull(vm.uiState.value.session)
        assertEquals("+919876543210", repo.pending?.phone)

        // Invalid OTP fails without authenticating
        vm.verifySignupOtp("ramesh@example.com", "999999")
        advanceUntilIdle()
        assertNull(vm.uiState.value.session)
        assertNotNull(vm.uiState.value.errorMessage)

        // Valid OTP authenticates and clears pending state
        vm.verifySignupOtp("ramesh@example.com", "123456")
        advanceUntilIdle()
        assertNotNull(vm.uiState.value.session)
        assertNull(vm.uiState.value.confirmationPendingEmail)
    }

    @Test
    fun supabaseDuplicateSignupJsonDeserializesEmptyIdentities() {
        val dupJson = """
            {
              "id": "f1a4b266-5e4b-5567-990f-4be0560d4e8d",
              "aud": "authenticated",
              "email": "demo.farmer02@example.test",
              "identities": []
            }
        """.trimIndent()
        val parsed = Gson().fromJson(dupJson, SupabaseTokenResponse::class.java)
        assertNotNull(parsed.identities)
        assertTrue(parsed.identities!!.isEmpty())
        assertNull(parsed.accessToken)

        val newJson = """
            {
              "id": "new-user-uuid",
              "email": "fresh@example.test",
              "identities": [{"id": "id-1", "provider": "email"}]
            }
        """.trimIndent()
        val newParsed = Gson().fromJson(newJson, SupabaseTokenResponse::class.java)
        assertNotNull(newParsed.identities)
        assertFalse(newParsed.identities!!.isEmpty())
    }
}
