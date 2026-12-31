package com.cropdoctor.ai.scanner

import android.net.Uri
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.ScanShareInfo
import com.cropdoctor.ai.domain.model.ScanShareResult
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ScanUiState(
    val isAnalyzing: Boolean = false,
    val isLoadingHistory: Boolean = false,
    val isLoadingReportDetail: Boolean = false,
    val isSendingChat: Boolean = false,
    val isSharing: Boolean = false,
    val selectedImageUri: Uri? = null,
    val latestResult: ScanReport? = null,
    val scans: List<ScanReport> = emptyList(),
    val selectedScan: ScanReport? = null,
    val selectedFarmFilter: String? = null,
    val feedbackSubmittedForScanIds: Set<String> = emptySet(),
    val latestShareResult: ScanShareResult? = null,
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
        _uiState.update { it.copy(selectedScan = scan, latestShareResult = null, infoMessage = null, errorMessage = null) }
    }

    fun ensureScanLocalized(scanId: String, language: String) {
        val current = _uiState.value.selectedScan
        if (current?.id == scanId && current.detailedReport?.language == language) return
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingReportDetail = true) }
            when (val res = scanRepository.getScan(scanId, language)) {
                is ApiResult.Success -> _uiState.update { state ->
                    state.copy(
                        isLoadingReportDetail = false,
                        selectedScan = res.data,
                        scans = state.scans.map { if (it.id == res.data.id) res.data else it },
                    )
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isLoadingReportDetail = false, errorMessage = res.message) }
                }
            }
        }
    }

    fun toggleActionChecklist(scanId: String, itemId: String, completed: Boolean) {
        // Optimistic UI update
        _uiState.update { state ->
            val target = state.selectedScan ?: return@update state
            if (target.id != scanId) return@update state
            val updatedMap = target.actionChecklist.toMutableMap().apply { put(itemId, completed) }
            state.copy(selectedScan = target.copy(actionChecklist = updatedMap))
        }
        viewModelScope.launch {
            when (val res = scanRepository.toggleChecklistItem(scanId, itemId, completed)) {
                is ApiResult.Success -> _uiState.update { state ->
                    val target = state.selectedScan
                    if (target?.id == scanId) {
                        val updated = target.copy(actionChecklist = res.data)
                        state.copy(
                            selectedScan = updated,
                            scans = state.scans.map { if (it.id == scanId) updated else it },
                        )
                    } else state
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                }
            }
        }
    }

    fun sendChatMessage(scanId: String, message: String, language: String) {
        val trimmed = message.trim()
        if (trimmed.isEmpty() || _uiState.value.isSendingChat) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSendingChat = true, errorMessage = null) }
            when (val res = scanRepository.sendReportChatMessage(scanId, trimmed, language)) {
                is ApiResult.Success -> _uiState.update { state ->
                    val target = state.selectedScan
                    val updated = target?.takeIf { it.id == scanId }?.copy(chatHistory = res.data)
                    state.copy(
                        isSendingChat = false,
                        selectedScan = updated ?: target,
                        scans = if (updated != null) state.scans.map { if (it.id == scanId) updated else it } else state.scans,
                    )
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isSendingChat = false, errorMessage = res.message) }
                }
            }
        }
    }

    fun generateShareLink(scanId: String, language: String, onReady: (ScanShareResult?) -> Unit) {
        if (_uiState.value.isSharing) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSharing = true, errorMessage = null) }
            when (val res = scanRepository.createShareLink(scanId, language)) {
                is ApiResult.Success -> {
                    _uiState.update { state ->
                        val target = state.selectedScan?.takeIf { it.id == scanId }
                            ?.copy(shareInfo = ScanShareInfo(active = true, expiresAt = res.data.expiresAt))
                        state.copy(
                            isSharing = false,
                            latestShareResult = res.data,
                            selectedScan = target ?: state.selectedScan,
                        )
                    }
                    onReady(res.data)
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(isSharing = false, errorMessage = res.message) }
                    onReady(null)
                }
            }
        }
    }

    fun revokeShareLink(scanId: String) {
        viewModelScope.launch {
            when (val res = scanRepository.revokeShareLink(scanId)) {
                is ApiResult.Success -> _uiState.update { state ->
                    val target = state.selectedScan?.takeIf { it.id == scanId }
                        ?.copy(shareInfo = ScanShareInfo(active = false, expiresAt = null))
                    state.copy(
                        latestShareResult = null,
                        selectedScan = target ?: state.selectedScan,
                        infoMessage = "Share link revoked.",
                    )
                }
                is ApiResult.Error -> {
                    if (res.isUnauthorized) onUnauthorized()
                    else _uiState.update { it.copy(errorMessage = res.message) }
                }
            }
        }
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
