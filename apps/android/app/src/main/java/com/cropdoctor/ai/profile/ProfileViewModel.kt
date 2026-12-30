package com.cropdoctor.ai.profile

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ProfileRepository
import com.cropdoctor.ai.domain.model.FarmerProfile
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ProfileUiState(
    val isLoading: Boolean = false,
    val isSaving: Boolean = false,
    val profile: FarmerProfile? = null,
    val errorMessage: String? = null,
    val successMessage: String? = null,
)

class ProfileViewModel(
    private val profileRepository: ProfileRepository,
    private val onUnauthorized: () -> Unit,
) : ViewModel() {

    private val _uiState = MutableStateFlow(ProfileUiState())
    val uiState: StateFlow<ProfileUiState> = _uiState.asStateFlow()

    fun loadProfile() {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            when (val res = profileRepository.getProfile()) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isLoading = false, profile = res.data)
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isLoading = false, errorMessage = res.message) }
                }
            }
        }
    }

    fun updateProfile(
        fullName: String,
        phone: String,
        preferredLanguage: String,
        district: String,
        state: String,
        onSuccess: () -> Unit,
    ) {
        if (fullName.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Full name is required.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            when (
                val res = profileRepository.updateProfile(
                    fullName = fullName,
                    phone = phone,
                    preferredLanguage = preferredLanguage,
                    district = district,
                    state = state,
                )
            ) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isSaving = false,
                            profile = res.data,
                            successMessage = "Profile updated successfully.",
                        )
                    }
                    onSuccess()
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isSaving = false, errorMessage = res.message) }
                }
            }
        }
    }
}
