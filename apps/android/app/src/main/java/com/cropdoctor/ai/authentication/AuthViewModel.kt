package com.cropdoctor.ai.authentication

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.repository.AuthRepository
import com.cropdoctor.ai.domain.model.UserSession
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class AuthUiState(
    val isCheckingSession: Boolean = true,
    val isLoading: Boolean = false,
    val session: UserSession? = null,
    val confirmationPendingEmail: String? = null,
    val resendCountdownSeconds: Int = 0,
    val errorMessage: String? = null,
    val infoMessage: String? = null,
    val isConfigured: Boolean = true,
)

class AuthViewModel(
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val initialSession = authRepository.session.value
    private val initialPendingEmail = if (initialSession == null) authRepository.getPendingSignup()?.email else null
    private var countdownJob: Job? = null

    private val _uiState = MutableStateFlow(
        AuthUiState(
            isCheckingSession = initialSession != null,
            session = null,
            confirmationPendingEmail = initialPendingEmail,
            isConfigured = authRepository.isConfigured(),
        ),
    )
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            authRepository.session.collect { sess ->
                _uiState.update { state ->
                    if (state.isCheckingSession) state else state.copy(session = sess)
                }
            }
        }
        if (initialSession != null) {
            viewModelScope.launch {
                val restored = authRepository.restoreSession()
                _uiState.update { it.copy(isCheckingSession = false, session = restored) }
            }
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, infoMessage = null) }
    }

    fun signIn(email: String, password: String) {
        if (_uiState.value.isLoading) return
        val cleanEmail = Validators.normalizeEmail(email)
        if (!Validators.isValidEmail(cleanEmail)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        if (!Validators.isValidPassword(password)) {
            _uiState.update { it.copy(errorMessage = "Password must be at least 6 characters.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.signIn(cleanEmail, password)) {
                is ApiResult.Success -> {
                    authRepository.clearPendingSignup()
                    _uiState.update {
                        it.copy(isLoading = false, session = res.data, confirmationPendingEmail = null)
                    }
                }
                is ApiResult.Error -> {
                    val notConfirmed = res.message.contains("not confirmed", ignoreCase = true) ||
                        res.message.contains("email_not_confirmed", ignoreCase = true) ||
                        res.message.contains("not verified", ignoreCase = true)
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            confirmationPendingEmail = if (notConfirmed) cleanEmail else it.confirmationPendingEmail,
                            errorMessage = res.message,
                        )
                    }
                }
            }
        }
    }

    private fun startResendCountdown(seconds: Int = 60) {
        countdownJob?.cancel()
        countdownJob = viewModelScope.launch {
            for (sec in seconds downTo 0) {
                _uiState.update { it.copy(resendCountdownSeconds = sec) }
                if (sec > 0) delay(1_000L)
            }
        }
    }

    fun register(
        fullName: String,
        email: String,
        mobileNumber: String,
        password: String,
        confirmPassword: String,
        preferredLanguage: String = "mr",
    ) {
        if (_uiState.value.isLoading) return
        val cleanEmail = Validators.normalizeEmail(email)
        if (fullName.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Full name is required.") }
            return
        }
        if (!Validators.isValidEmail(cleanEmail)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        if (!Validators.isValidMobileNumber(mobileNumber)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid 10-digit mobile number.") }
            return
        }
        if (!Validators.isValidPassword(password)) {
            _uiState.update { it.copy(errorMessage = "Password must be at least 6 characters.") }
            return
        }
        if (password != confirmPassword) {
            _uiState.update { it.copy(errorMessage = "Passwords do not match.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (
                val res = authRepository.register(
                    fullName = fullName,
                    email = cleanEmail,
                    phone = mobileNumber,
                    password = password,
                    preferredLanguage = preferredLanguage,
                )
            ) {
                is ApiResult.Success -> {
                    if (res.data) {
                        _uiState.update {
                            it.copy(isLoading = false, confirmationPendingEmail = null, infoMessage = null)
                        }
                    } else {
                        _uiState.update {
                            it.copy(
                                isLoading = false,
                                confirmationPendingEmail = cleanEmail,
                                infoMessage = "6-digit verification code sent to $cleanEmail.",
                            )
                        }
                        startResendCountdown(60)
                    }
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun verifySignupOtp(email: String, otp: String) {
        if (_uiState.value.isLoading) return
        val cleanEmail = Validators.normalizeEmail(email)
        val cleanOtp = otp.trim()
        if (!Validators.isValidEmail(cleanEmail)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        if (!Validators.isValidOtp(cleanOtp)) {
            _uiState.update { it.copy(errorMessage = "Enter the exact 6-digit verification code sent to your email.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.verifySignupOtp(cleanEmail, cleanOtp)) {
                is ApiResult.Success -> {
                    countdownJob?.cancel()
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            session = res.data,
                            confirmationPendingEmail = null,
                            resendCountdownSeconds = 0,
                            infoMessage = null,
                        )
                    }
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun cancelPendingVerification() {
        countdownJob?.cancel()
        authRepository.clearPendingSignup()
        _uiState.update {
            it.copy(
                confirmationPendingEmail = null,
                resendCountdownSeconds = 0,
                errorMessage = null,
                infoMessage = null,
            )
        }
    }

    fun resendConfirmation(email: String) {
        if (_uiState.value.isLoading || _uiState.value.resendCountdownSeconds > 0) return
        val cleanEmail = Validators.normalizeEmail(email)
        if (!Validators.isValidEmail(cleanEmail)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.resendConfirmation(cleanEmail)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            infoMessage = "A new verification code has been sent to ${email.trim()}.",
                        )
                    }
                    startResendCountdown(60)
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun sendPasswordReset(email: String) {
        if (!Validators.isValidEmail(email)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.sendPasswordReset(email)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(
                        isLoading = false,
                        infoMessage = "If an account exists for this email, a reset link has been sent.",
                    )
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun updatePassword(newPassword: String, confirmPassword: String) {
        if (!Validators.isValidPassword(newPassword)) {
            _uiState.update { it.copy(errorMessage = "Password must be at least 6 characters.") }
            return
        }
        if (newPassword != confirmPassword) {
            _uiState.update { it.copy(errorMessage = "Passwords do not match.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.updatePassword(newPassword)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isLoading = false, infoMessage = "Password updated successfully.")
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            authRepository.logout()
            _uiState.update { it.copy(session = null, errorMessage = null, infoMessage = null) }
        }
    }

    fun onSessionExpired() {
        authRepository.handleSessionExpired()
        _uiState.update {
            it.copy(session = null, errorMessage = "Your session expired. Please log in again.")
        }
    }
}
