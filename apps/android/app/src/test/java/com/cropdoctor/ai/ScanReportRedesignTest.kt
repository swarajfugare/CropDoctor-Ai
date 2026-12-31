package com.cropdoctor.ai

import com.cropdoctor.ai.domain.model.ChemicalGuidance
import com.cropdoctor.ai.domain.model.DetailedScanReport
import com.cropdoctor.ai.domain.model.NextActionPlan
import com.cropdoctor.ai.domain.model.ScanReport
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ScanReportRedesignTest {

    @Test
    fun `first action selects immediate action before checklist fallback`() {
        val report = ScanReport(
            id = "scan-1",
            farmId = "farm-1",
            plotId = null,
            cropId = null,
            cropName = "Tomato",
            predictedIssue = "Tomato_Early_Blight",
            confidence = 0.88,
            isLowConfidence = false,
            modelReady = true,
            modelVersion = "hidden",
            reviewStatus = "pending",
            limitations = "Screening guidance only.",
            farmerNotes = null,
            signedImageUrl = null,
            quality = null,
            advisory = null,
            createdAt = "2026-12-31T10:00:00Z",
            detailedReport = DetailedScanReport(
                language = "mr",
                localizedTitle = "टोमॅटो अर्ली ब्लाईट (Early Blight)",
                severityLevel = "moderate",
                immediateActions = listOf("Remove heavily spotted lower leaves carefully."),
                nextActionPlan = NextActionPlan(
                    immediate = listOf("Check nearby plants"),
                    next3Days = listOf("Inspect underside of leaves"),
                    next7Days = listOf("Rescan after 7 days"),
                    followUp = "Re-scan in 5 days",
                ),
            ),
        )

        val firstAction = report.detailedReport?.immediateActions?.firstOrNull()
            ?: report.detailedReport?.nextActionPlan?.immediate?.firstOrNull()
            ?: report.limitations

        assertEquals("Remove heavily spotted lower leaves carefully.", firstAction)
    }

    @Test
    fun `low confidence and missing detailed report fall back safely`() {
        val report = ScanReport(
            id = "scan-low",
            farmId = "farm-1",
            plotId = null,
            cropId = null,
            cropName = null,
            predictedIssue = "unable_to_identify_reliably",
            confidence = 0.35,
            isLowConfidence = true,
            modelReady = true,
            modelVersion = "hidden",
            reviewStatus = "needs_review",
            limitations = "Please retake a clear leaf photo in daylight.",
            farmerNotes = null,
            signedImageUrl = null,
            quality = null,
            advisory = null,
            createdAt = "2026-12-31T10:00:00Z",
            detailedReport = null,
        )

        assertTrue(report.isLowConfidence)
        assertNull(report.detailedReport)
        assertFalse(report.limitations.isBlank())
    }

    @Test
    fun `long disease name and chemical safety guidance preserve non-invented structure`() {
        val detail = DetailedScanReport(
            language = "hi",
            localizedTitle = "बहुत लंबा रोग का नाम — टमाटर की पत्तियों का प्रारंभिक झुलसा रोग और संभावित फफूंद संक्रमण",
            chemicalGuidance = ChemicalGuidance(
                applicable = false,
                note = "Consult an agronomist before spraying.",
                safetyPrecautions = listOf("Wear gloves and mask"),
            ),
        )
        assertTrue(detail.localizedTitle.length > 50)
        assertFalse(detail.chemicalGuidance.applicable)
        assertEquals(1, detail.chemicalGuidance.safetyPrecautions.size)
    }

    @Test
    fun `required report redesign strings exist in en, hi, and mr resources`() {
        val requiredKeys = listOf(
            "report_what_was_found",
            "report_first_action_title",
            "report_how_to_treat_title",
            "report_understand_problem_title",
            "report_feedback_thanks",
            "report_share_preview_title",
            "report_share_now",
            "report_share_heading",
        )
        val resDirs = listOf("values", "values-hi", "values-mr")
        val baseDir = listOf(
            File("app/src/main/res"),
            File("src/main/res"),
            File("apps/android/app/src/main/res"),
        ).firstOrNull { it.exists() } ?: error("Could not locate res directory")

        for (dir in resDirs) {
            val content = File(baseDir, "$dir/strings.xml").readText()
            for (key in requiredKeys) {
                assertTrue("Missing $key in $dir/strings.xml", content.contains("name=\"$key\""))
            }
        }
    }
}
