package com.cropdoctor.ai

import android.net.Uri
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.scanner.ScanUiState
import com.cropdoctor.ai.scanner.ScanViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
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

@OptIn(ExperimentalCoroutinesApi::class)
class ScanViewModelTest {

    private val testDispatcher = StandardTestDispatcher()

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `analyzeSelectedImage without image sets helpful error message`() = runTest {
        val repo = FakeScanRepository()
        val vm = ScanViewModel(repo, onUnauthorized = {})

        vm.analyzeSelectedImage("farm-1", null, null, null, "en", isOnline = true)

        assertFalse(vm.uiState.value.isAnalyzing)
        assertNotNull(vm.uiState.value.errorMessage)
        assertEquals(0, repo.analyzeCalls)
    }

    @Test
    fun `loadScans and submitFeedback update state and prevent duplicate feedback`() = runTest {
        val report = ScanReport(
            id = "scan-1",
            farmId = "farm-1",
            plotId = null,
            cropId = null,
            cropName = "Tomato",
            predictedIssue = "Early_Blight",
            confidence = 0.82,
            isLowConfidence = false,
            modelReady = true,
            modelVersion = "gemini-3.5-flash-lite",
            reviewStatus = "screened",
            limitations = "AI screening only",
            farmerNotes = null,
            signedImageUrl = null,
            quality = null,
            advisory = null,
            createdAt = "2026-12-31",
        )
        val repo = FakeScanRepository(scans = listOf(report))
        val vm = ScanViewModel(repo, onUnauthorized = {})

        vm.loadScans(language = "mr")
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.scans.size)
        assertFalse(vm.uiState.value.isLoadingHistory)

        vm.selectScan(report)
        assertEquals("scan-1", vm.uiState.value.selectedScan?.id)

        vm.submitFeedback("scan-1", "helpful")
        advanceUntilIdle()
        assertTrue("scan-1" in vm.uiState.value.feedbackSubmittedForScanIds)
        assertEquals(1, repo.feedbackCalls)

        // Duplicate feedback submission is prevented
        vm.submitFeedback("scan-1", "helpful")
        advanceUntilIdle()
        assertEquals(1, repo.feedbackCalls)
    }

    @Test
    fun `loadScans error sets errorMessage without crashing`() = runTest {
        val repo = FakeScanRepository(listError = ApiResult.Error("Network unavailable"))
        val vm = ScanViewModel(repo, onUnauthorized = {})

        vm.loadScans()
        advanceUntilIdle()

        assertFalse(vm.uiState.value.isLoadingHistory)
        assertEquals("Network unavailable", vm.uiState.value.errorMessage)
        assertNull(vm.uiState.value.latestResult)
    }

    @Test
    fun `scan ui state default values are clean`() {
        val state = ScanUiState()
        assertFalse(state.isAnalyzing)
        assertFalse(state.isLoadingHistory)
        assertNull(state.selectedImageUri)
        assertNull(state.latestResult)
        assertTrue(state.scans.isEmpty())
    }

    private class FakeScanRepository(
        private val scans: List<ScanReport> = emptyList(),
        private val listError: ApiResult.Error? = null,
    ) : ScanRepository {
        var analyzeCalls = 0
        var feedbackCalls = 0

        override suspend fun analyzeScan(
            imageUri: Uri,
            farmId: String,
            plotId: String?,
            cropId: String?,
            farmerNotes: String?,
            language: String,
            isOnline: Boolean,
        ): ApiResult<ScanReport> {
            analyzeCalls++
            return ApiResult.Error("Not invoked in unit test")
        }

        override suspend fun queueOfflineScan(
            imageUri: Uri,
            farmId: String,
            plotId: String?,
            cropId: String?,
            farmerNotes: String?,
            language: String,
        ): String = "queued-1"

        override suspend fun listScans(
            farmId: String?,
            plotId: String?,
            cropId: String?,
            language: String,
        ): ApiResult<List<ScanReport>> = listError ?: ApiResult.Success(scans)

        override suspend fun getScan(scanId: String, language: String): ApiResult<ScanReport> =
            ApiResult.Error("Not found")

        override suspend fun submitFeedback(
            scanId: String,
            feedbackType: String,
            comment: String?,
        ): ApiResult<Unit> {
            feedbackCalls++
            return ApiResult.Success(Unit)
        }
    }
}
