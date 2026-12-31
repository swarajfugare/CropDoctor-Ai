package com.cropdoctor.ai.scanner

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.domain.model.ScanReport
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ScanUiState(
    val isAnalyzing: Boolean = false,
    val isLoadingHistory: Boolean = false,
    val selectedImageUri: Uri? = null,
    val latestResult: ScanReport? = null,
    val scans: List<ScanReport> = emptyList(),
    val selectedScan: ScanReport? = null,
    val selectedFarmFilter: String? = null,
    val feedbackSubmittedForScanIds: Set<String> = emptySet(),
    val errorMessage: String? = null,
    val infoMessage: String? = null,
)

class ScanViewModel(
    private val scanRepository: ScanRepository,
    private val onUnauthorized: () -> Unit,
) : ViewModel() {

    private val _uiState = MutableStateFlow(ScanUiState())
    val uiState: StateFlow<ScanUiState> = _uiState.asStateFlow()

    fun setSelectedImage(uri: Uri?) {
        _uiState.update { it.copy(selectedImageUri = uri, latestResult = null, errorMessage = null, infoMessage = null) }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, infoMessage = null) }
    }

    fun analyzeSelectedImage(
        farmId: String,
        plotId: String?,
        cropId: String?,
        farmerNotes: String?,
        language: String,
        isOnline: Boolean,
    ) {
        if (_uiState.value.isAnalyzing) return
        val uri = _uiState.value.selectedImageUri
        if (uri == null) {
            _uiState.update { it.copy(errorMessage = "Please capture or choose a leaf photo first.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isAnalyzing = true, errorMessage = null, infoMessage = null) }
            when (
                val res = scanRepository.analyzeScan(
                    imageUri = uri,
                    farmId = farmId,
                    plotId = plotId,
                    cropId = cropId,
                    farmerNotes = farmerNotes,
                    language = language,
                    isOnline = isOnline,
                )
            ) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isAnalyzing = false,
                            latestResult = res.data,
                            infoMessage = "Scan report saved.",
                        )
                    }
                    loadScans(farmId = _uiState.value.selectedFarmFilter, language = language)
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update {
                        it.copy(
                            isAnalyzing = false,
                            errorMessage = res.message,
                        )
                    }
                }
            }
        }
    }

    fun loadScans(farmId: String? = null, plotId: String? = null, cropId: String? = null, language: String = "en") {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingHistory = true, selectedFarmFilter = farmId, errorMessage = null) }
            when (val res = scanRepository.listScans(farmId, plotId, cropId, language)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isLoadingHistory = false, scans = res.data)
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isLoadingHistory = false, errorMessage = res.message) }
                }
            }
        }
    }

    fun selectScan(scan: ScanReport) {
        _uiState.update { it.copy(selectedScan = scan, infoMessage = null, errorMessage = null) }
    }

    fun submitFeedback(scanId: String, feedbackType: String) {
        if (scanId in _uiState.value.feedbackSubmittedForScanIds) {
            _uiState.update { it.copy(infoMessage = "Feedback already submitted for this scan.") }
            return
        }
        viewModelScope.launch {
            when (val res = scanRepository.submitFeedback(scanId, feedbackType, null)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(
                        infoMessage = "Thank you for your feedback.",
                        feedbackSubmittedForScanIds = it.feedbackSubmittedForScanIds + scanId,
                    )
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(errorMessage = res.message) }
                }
            }
        }
    }
}
