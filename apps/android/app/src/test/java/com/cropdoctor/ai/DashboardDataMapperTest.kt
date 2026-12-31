package com.cropdoctor.ai

import com.cropdoctor.ai.dashboard.DashboardDataMapper
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.IntelligenceOverview
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.WeatherSnapshot
import com.cropdoctor.ai.farm.FarmUiState
import com.cropdoctor.ai.reports.Phase5UiState
import com.cropdoctor.ai.scanner.ScanUiState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DashboardDataMapperTest {

    @Test
    fun `empty dashboard state returns zero counts and hasFarmData false`() {
        val metrics = DashboardDataMapper.buildMetrics(
            farmUiState = FarmUiState(),
            scanState = ScanUiState(),
            phase5State = Phase5UiState(),
        )
        assertEquals(0, metrics.totalFarms)
        assertEquals(0, metrics.activeCrops)
        assertEquals(0, metrics.totalScans)
        assertNull(metrics.totalAreaDisplay)
        assertFalse(metrics.hasFarmData)
    }

    @Test
    fun `dashboard metrics aggregate real farms, intelligence, and scan health`() {
        val farms = listOf(
            Farm(
                id = "f1",
                ownerId = "u1",
                name = "North Plot",
                village = null,
                district = null,
                state = null,
                approximateLocation = null,
                area = 2.5,
                areaUnit = "acre",
            ),
        )
        val scans = listOf(
            ScanReport(
                id = "s1",
                farmId = "f1",
                plotId = null,
                cropId = null,
                cropName = "Tomato",
                predictedIssue = "Healthy Leaf",
                confidence = 0.91,
                isLowConfidence = false,
                modelReady = true,
                modelVersion = "gemini-3.5-flash-lite",
                reviewStatus = "screened",
                limitations = "AI screening only",
                farmerNotes = null,
                signedImageUrl = null,
                quality = null,
                advisory = null,
                createdAt = "2026-12-30",
            ),
            ScanReport(
                id = "s2",
                farmId = "f1",
                plotId = null,
                cropId = null,
                cropName = "Tomato",
                predictedIssue = "Early Blight",
                confidence = 0.55,
                isLowConfidence = true,
                modelReady = true,
                modelVersion = "gemini-3.5-flash-lite",
                reviewStatus = "needs_review",
                limitations = "AI screening only",
                farmerNotes = null,
                signedImageUrl = null,
                quality = null,
                advisory = null,
                createdAt = "2026-12-31",
            ),
        )
        val intel = IntelligenceOverview(
            totalFarmArea = 2.5,
            areaUnitSummary = "acre",
            activeCropsCount = 2,
            totalExpenses = 100.0,
            totalIncome = 0.0,
            netBalance = -100.0,
            currency = "INR",
            weather = WeatherSnapshot(false, "open-meteo", null, null, null, null, null, "Offline"),
            recommendations = emptyList(),
        )

        val metrics = DashboardDataMapper.buildMetrics(
            farmUiState = FarmUiState(farms = farms, activeCrops = 2),
            scanState = ScanUiState(scans = scans),
            phase5State = Phase5UiState(intelligence = intel),
        )

        assertTrue(metrics.hasFarmData)
        assertEquals(1, metrics.totalFarms)
        assertEquals(2, metrics.activeCrops)
        assertEquals(2, metrics.totalScans)
        assertEquals("2.5 acre", metrics.totalAreaDisplay)
        assertEquals(1, metrics.healthyScans)
        assertEquals(1, metrics.affectedScans)

        assertFalse(DashboardDataMapper.isLowConfidenceScan(scans[0]))
        assertTrue(DashboardDataMapper.isLowConfidenceScan(scans[1]))
    }
}
