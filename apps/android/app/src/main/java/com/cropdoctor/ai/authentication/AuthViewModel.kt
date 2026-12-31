package com.cropdoctor.ai.authentication

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.repository.AuthRepository
import com.cropdoctor.ai.domain.model.UserSession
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
    val errorMessage: String? = null,
    val infoMessage: String? = null,
    val isConfigured: Boolean = true,
)

class AuthViewModel(
    private val authRepository: AuthRepository,
) : ViewModel() {

    private val initialSession = authRepository.session.value
    private val needsImmediateRefresh = initialSession != null && initialSession.isExpired()

    private val _uiState = MutableStateFlow(
        AuthUiState(
            isCheckingSession = needsImmediateRefresh,
            session = initialSession,
            isConfigured = authRepository.isConfigured(),
        ),
    )
    val uiState: StateFlow<AuthUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            authRepository.session.collect { sess ->
                _uiState.update { it.copy(session = sess) }
            }
        }
        if (needsImmediateRefresh) {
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
        if (!Validators.isValidEmail(email)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        if (!Validators.isValidPassword(password)) {
            _uiState.update { it.copy(errorMessage = "Password must be at least 6 characters.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.signIn(email, password)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isLoading = false, session = res.data)
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun register(fullName: String, email: String, password: String, confirmPassword: String) {
        if (fullName.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Full name is required.") }
            return
        }
        if (!Validators.isValidEmail(email)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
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
            when (val res = authRepository.register(fullName, email, password)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(
                        isLoading = false,
                        confirmationPendingEmail = if (res.data) null else email.trim(),
                        infoMessage = if (res.data) null
                        else "Account created. Check your email for the confirmation link before logging in.",
                    )
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoading = false, errorMessage = res.message)
                }
            }
        }
    }

    fun resendConfirmation(email: String) {
        if (!Validators.isValidEmail(email)) {
            _uiState.update { it.copy(errorMessage = "Enter a valid email address.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, infoMessage = null) }
            when (val res = authRepository.resendConfirmation(email)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(
                        isLoading = false,
                        infoMessage = "Confirmation email resent. Check your inbox and spam folder.",
                    )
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
