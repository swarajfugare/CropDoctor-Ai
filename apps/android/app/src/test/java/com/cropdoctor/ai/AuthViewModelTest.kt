package com.cropdoctor.ai

import com.cropdoctor.ai.authentication.AuthViewModel
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.AuthRepository
import com.cropdoctor.ai.domain.model.UserSession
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
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class AuthViewModelTest {
    private val dispatcher = StandardTestDispatcher()

    private class FakeAuthRepo : AuthRepository {
        private val _session = MutableStateFlow<UserSession?>(null)
        override val session: StateFlow<UserSession?> = _session
        var failNextSignIn: Boolean = false

        override fun isConfigured(): Boolean = true
        override suspend fun restoreSession(): UserSession? = _session.value
        override suspend fun signIn(email: String, password: String): ApiResult<UserSession> {
            if (failNextSignIn) return ApiResult.Error("Invalid credentials", 401, true)
            val sess = UserSession("access", "refresh", "user-1", email, System.currentTimeMillis() / 1000L + 3600)
            _session.value = sess
            return ApiResult.Success(sess)
        }

        override suspend fun register(
            fullName: String,
            email: String,
            phone: String,
            password: String,
            preferredLanguage: String,
        ): ApiResult<Boolean> = ApiResult.Success(false)

        override suspend fun verifySignupOtp(email: String, otp: String): ApiResult<UserSession> {
            val sess = UserSession("access", "refresh", "user-1", email, System.currentTimeMillis() / 1000L + 3600)
            _session.value = sess
            return ApiResult.Success(sess)
        }

        override fun getPendingSignup(): com.cropdoctor.ai.data.prefs.SessionPreferences.PendingSignup? = null
        override fun clearPendingSignup() {}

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

    @Before
    fun setup() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun signInSuccessAndLogout() = runTest {
        val vm = AuthViewModel(FakeAuthRepo())
        advanceUntilIdle()
        vm.signIn("farmer@example.com", "Secret123")
        advanceUntilIdle()
        assertNotNull(vm.uiState.value.session)
        assertNull(vm.uiState.value.errorMessage)

        vm.logout()
        advanceUntilIdle()
        assertNull(vm.uiState.value.session)
    }

    @Test
    fun invalidEmailShowsValidationError() = runTest {
        val vm = AuthViewModel(FakeAuthRepo())
        advanceUntilIdle()
        vm.signIn("bad-email", "Secret123")
        assertNotNull(vm.uiState.value.errorMessage)
        assertNull(vm.uiState.value.session)
    }

    @Test
    fun passwordMismatchOnRegisterShowsError() = runTest {
        val vm = AuthViewModel(FakeAuthRepo())
        advanceUntilIdle()
        vm.register("Farmer", "farmer@example.com", "9876543210", "Secret123", "Different123")
        assertEquals("Passwords do not match.", vm.uiState.value.errorMessage)
    }
}
