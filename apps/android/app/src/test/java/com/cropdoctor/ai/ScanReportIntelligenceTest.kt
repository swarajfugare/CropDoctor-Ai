package com.cropdoctor.ai

import android.net.Uri
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.repository.ScanRepository
import com.cropdoctor.ai.domain.model.DetailedScanReport
import com.cropdoctor.ai.domain.model.ScanChatMessage
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.ScanShareResult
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
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class ScanReportIntelligenceTest {

    private val testDispatcher = StandardTestDispatcher()

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private fun sampleReport() = ScanReport(
        id = "scan-intel-1",
        farmId = "farm-1",
        plotId = null,
        cropId = null,
        cropName = "Tomato",
        predictedIssue = "Early_Blight",
        confidence = 0.84,
        isLowConfidence = false,
        modelReady = true,
        modelVersion = "gemini:gemini-3.5-flash-lite",
        reviewStatus = "unreviewed",
        limitations = "AI screening only",
        farmerNotes = null,
        signedImageUrl = null,
        quality = null,
        advisory = null,
        createdAt = "2026-12-31T10:00:00Z",
        detailedReport = DetailedScanReport(
            language = "mr",
            localizedTitle = "टोमॅटो अर्ली ब्लाइट",
            severityLevel = "moderate",
        ),
    )

    @Test
    fun `checklist toggle, report chat, and share link creation update state`() = runTest {
        val repo = FakeIntelligenceRepo()
        val vm = ScanViewModel(repo, onUnauthorized = {})
        val report = sampleReport()

        vm.selectScan(report)
        vm.toggleActionChecklist(report.id, "imm_0", true)
        assertTrue(vm.uiState.value.selectedScan?.actionChecklist?.get("imm_0") == true)
        advanceUntilIdle()
        assertEquals(1, repo.checklistCalls)

        // Blank chat message is ignored
        vm.sendChatMessage(report.id, "   ", "mr")
        advanceUntilIdle()
        assertEquals(0, repo.chatCalls)

        vm.sendChatMessage(report.id, "हा रोग का झाला?", "mr")
        advanceUntilIdle()
        assertEquals(1, repo.chatCalls)
        assertEquals(2, vm.uiState.value.selectedScan?.chatHistory?.size)

        var capturedUrl: String? = null
        vm.generateShareLink(report.id, "mr") { res ->
            capturedUrl = res?.shareUrl
        }
        advanceUntilIdle()
        assertEquals("https://farmer.refixer.in/report/share/tok123", capturedUrl)
        assertTrue(vm.uiState.value.selectedScan?.shareInfo?.active == true)

        vm.revokeShareLink(report.id)
        advanceUntilIdle()
        assertFalse(vm.uiState.value.selectedScan?.shareInfo?.active ?: true)
    }

    private class FakeIntelligenceRepo : ScanRepository {
        var checklistCalls = 0
        var chatCalls = 0

        override suspend fun analyzeScan(
            imageUri: Uri,
            farmId: String,
            plotId: String?,
            cropId: String?,
            farmerNotes: String?,
            language: String,
            isOnline: Boolean,
        ): ApiResult<ScanReport> = ApiResult.Error("unused")

        override suspend fun queueOfflineScan(
            imageUri: Uri,
            farmId: String,
            plotId: String?,
            cropId: String?,
            farmerNotes: String?,
            language: String,
        ): String = "q1"

        override suspend fun listScans(
            farmId: String?,
            plotId: String?,
            cropId: String?,
            language: String,
        ): ApiResult<List<ScanReport>> = ApiResult.Success(emptyList())

        override suspend fun getScan(scanId: String, language: String): ApiResult<ScanReport> =
            ApiResult.Error("unused")

        override suspend fun submitFeedback(
            scanId: String,
            feedbackType: String,
            comment: String?,
        ): ApiResult<Unit> = ApiResult.Success(Unit)

        override suspend fun toggleChecklistItem(
            scanId: String,
            itemId: String,
            completed: Boolean,
        ): ApiResult<Map<String, Boolean>> {
            checklistCalls++
            return ApiResult.Success(mapOf(itemId to completed))
        }

        override suspend fun sendReportChatMessage(
            scanId: String,
            message: String,
            language: String,
        ): ApiResult<List<ScanChatMessage>> {
            chatCalls++
            return ApiResult.Success(
                listOf(
                    ScanChatMessage("m1", "user", message, language, "2026-12-31"),
                    ScanChatMessage("m2", "assistant", "प्राथमिक माहिती", language, "2026-12-31"),
                ),
            )
        }

        override suspend fun createShareLink(scanId: String, language: String): ApiResult<ScanShareResult> =
            ApiResult.Success(ScanShareResult(scanId, "https://farmer.refixer.in/report/share/tok123", "2027-01-30"))

        override suspend fun revokeShareLink(scanId: String): ApiResult<Unit> = ApiResult.Success(Unit)
    }
}
