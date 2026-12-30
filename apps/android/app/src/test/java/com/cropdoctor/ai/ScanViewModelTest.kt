package com.cropdoctor.ai.scanner

import android.net.Uri
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.domain.model.ScanReport
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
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

    private class FakeScanRepository : ScanRepository {
        val reports = mutableListOf<ScanReport>()
        var feedbackCalls = 0
        var failUnauthorized = false

        override suspend fun analyzeScan(
            imageUri: Uri,
            farmId: String,
            plotId: String?,
            cropId: String?,
            farmerNotes: String?,
            language: String,
            isOnline: Boolean,
        ): ApiResult<ScanReport> {
            if (failUnauthorized) return ApiResult.Error("Unauthorized", 401, isUnauthorized = true)
            val r = ScanReport(
                id = "scan-${reports.size + 1}",
                farmId = farmId,
                plotId = plotId,
                cropId = cropId,
                cropName = "Tomato",
                predictedIssue = "Early_Blight",
                confidence = 0.84,
                isLowConfidence = false,
                modelReady = true,
                modelVersion = "gemini-2.5-flash",
                reviewStatus = "pending_review",
                limitations = "AI guidance only.",
                farmerNotes = farmerNotes,
                signedImageUrl = null,
                quality = null,
                advisory = null,
                createdAt = "2026-12-30T10:00:00Z",
            )
            reports.add(r)
            return ApiResult.Success(r)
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
        ): ApiResult<List<ScanReport>> =
            ApiResult.Success(reports.filter { farmId == null || it.farmId == farmId })

        override suspend fun getScan(scanId: String, language: String): ApiResult<ScanReport> =
            reports.firstOrNull { it.id == scanId }?.let { ApiResult.Success(it) }
                ?: ApiResult.Error("Not found", 404)

        override suspend fun submitFeedback(
            scanId: String,
            feedbackType: String,
            comments: String?,
        ): ApiResult<Unit> {
            feedbackCalls++
            return ApiResult.Success(Unit)
        }
    }

    @Test
    fun scanHistoryAndFeedbackDeduplicationWork() = runTest {
        val repo = FakeScanRepository()
        var unauthorized = false
        val vm = ScanViewModel(repo, onUnauthorized = { unauthorized = true })

        // Missing image validation
        vm.analyzeSelectedImage("farm-1", "plot-1", "crop-1", null, "en", true)
        assertEquals("Please capture or choose a leaf photo first.", vm.uiState.value.errorMessage)

        // Seed scan history and load
        repo.reports.add(
            ScanReport(
                id = "scan-1",
                farmId = "farm-1",
                plotId = "plot-1",
                cropId = "crop-1",
                cropName = "Tomato",
                predictedIssue = "Early_Blight",
                confidence = 0.84,
                isLowConfidence = false,
                modelReady = true,
                modelVersion = "gemini-2.5-flash",
                reviewStatus = "pending_review",
                limitations = "AI guidance only.",
                farmerNotes = "spots",
                signedImageUrl = null,
                quality = null,
                advisory = null,
                createdAt = "2026-12-30T10:00:00Z",
            ),
        )
        vm.loadScans(farmId = "farm-1", language = "mr")
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.scans.size)
        assertEquals("plot-1", vm.uiState.value.scans.first().plotId)
        assertEquals("crop-1", vm.uiState.value.scans.first().cropId)

        // Feedback deduplication
        val scan = vm.uiState.value.scans.first()
        vm.selectScan(scan)
        vm.submitFeedback(scan.id, "helpful")
        advanceUntilIdle()
        vm.submitFeedback(scan.id, "helpful")
        advanceUntilIdle()
        assertEquals(1, repo.feedbackCalls)
        assertTrue(scan.id in vm.uiState.value.feedbackSubmittedForScanIds)
        assertEquals(false, unauthorized)
    }
}
