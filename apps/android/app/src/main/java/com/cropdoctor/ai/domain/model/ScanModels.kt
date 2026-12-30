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
)
