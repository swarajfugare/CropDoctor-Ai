package com.cropdoctor.ai

import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.remote.ScanReportDto
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ScanResponseMappingTest {
    @Test
    fun `scan dto preserves low confidence and model metadata accurately`() {
        val dto = ScanReportDto(
            id = "scan-1",
            farmId = "farm-1",
            predictedIssue = "Tomato Early Blight",
            confidence = 0.62,
            isLowConfidence = true,
            modelReady = true,
            modelVersion = "gemini:gemini-3.5-flash-lite",
            reviewStatus = "pending_review",
            limitations = "Preliminary screening only.",
            createdAt = "2026-12-31T10:00:00Z",
        )
        assertTrue(dto.isLowConfidence)
        assertEquals("pending_review", dto.reviewStatus)
        assertEquals(0.62, dto.confidence ?: 0.0, 0.001)
    }

    @Test
    fun `validators enforce valid email, non-negative decimals, and ISO dates`() {
        assertTrue(Validators.isValidEmail("farmer@example.com"))
        assertFalse(Validators.isValidEmail("not-an-email"))
        assertTrue(Validators.isValidNonNegativeDecimal("250.50"))
        assertFalse(Validators.isValidNonNegativeDecimal("-10"))
        assertTrue(Validators.isValidRequiredDate("2026-12-31"))
        assertFalse(Validators.isValidRequiredDate("31-12-2026"))
    }
}
