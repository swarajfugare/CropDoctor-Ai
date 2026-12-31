package com.cropdoctor.ai.domain.model

data class ImageQuality(
    val isAcceptable: Boolean,
    val width: Int,
    val height: Int,
    val blurScore: Double,
    val meanBrightness: Double,
    val vegetationRatio: Double,
    val issues: List<String>,
    val guidance: List<String>,
)

data class DiseaseAdvisory(
    val cropName: String,
    val diseaseName: String,
    val symptoms: String,
    val prevention: String?,
    val advisory: String?,
    val safetyNote: String?,
    val sourceUrl: String?,
    val reviewedBy: String?,
    val reviewedAt: String?,
)

data class ChemicalGuidance(
    val applicable: Boolean = false,
    val note: String = "",
    val activeIngredient: String? = null,
    val purpose: String? = null,
    val applicationMethod: String? = null,
    val safetyPrecautions: List<String> = emptyList(),
    val expertConsultationAdvice: String = "",
)

data class NextActionPlan(
    val immediate: List<String> = emptyList(),
    val next3Days: List<String> = emptyList(),
    val next7Days: List<String> = emptyList(),
    val followUp: String = "",
)

data class DetailedScanReport(
    val language: String = "en",
    val localizedTitle: String = "",
    val scientificName: String? = null,
    val category: String = "",
    val severityLevel: String = "unknown",
    val severityReason: String = "",
    val affectedPart: String = "",
    val summary: String = "",
    val confidenceExplanation: String = "",
    val requiresExpertConfirmation: Boolean = true,
    val problemOverview: String = "",
    val symptoms: List<String> = emptyList(),
    val earlySigns: List<String> = emptyList(),
    val progressionSigns: List<String> = emptyList(),
    val possibleCauses: List<String> = emptyList(),
    val cropImpact: List<String> = emptyList(),
    val immediateActions: List<String> = emptyList(),
    val organicTreatments: List<String> = emptyList(),
    val chemicalGuidance: ChemicalGuidance = ChemicalGuidance(),
    val nextActionPlan: NextActionPlan = NextActionPlan(),
    val safetyDisclaimer: String = "",
)

data class ScanChatMessage(
    val id: String,
    val role: String,
    val message: String,
    val language: String,
    val createdAt: String,
)

data class ScanShareInfo(
    val active: Boolean = false,
    val expiresAt: String? = null,
)

data class ScanShareResult(
    val scanId: String,
    val shareUrl: String,
    val expiresAt: String,
)

data class ScanReport(
    val id: String,
    val farmId: String,
    val plotId: String?,
    val cropId: String?,
    val cropName: String?,
    val predictedIssue: String,
    val confidence: Double?,
    val isLowConfidence: Boolean,
    val modelReady: Boolean,
    val modelVersion: String,
    val reviewStatus: String,
    val limitations: String,
    val farmerNotes: String?,
    val signedImageUrl: String?,
    val quality: ImageQuality?,
    val advisory: DiseaseAdvisory?,
    val createdAt: String,
    val detailedReport: DetailedScanReport? = null,
    val actionChecklist: Map<String, Boolean> = emptyMap(),
    val chatHistory: List<ScanChatMessage> = emptyList(),
    val shareInfo: ScanShareInfo = ScanShareInfo(),
)
