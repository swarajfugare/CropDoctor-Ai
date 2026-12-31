package com.cropdoctor.ai.data.remote

import com.google.gson.annotations.SerializedName

// --- Supabase Auth DTOs ---

data class SupabaseSignInRequest(
    val email: String,
    val password: String,
)

data class SupabaseSignUpRequest(
    val email: String,
    val password: String,
    val data: Map<String, String> = emptyMap(),
)

data class SupabaseRefreshRequest(
    @SerializedName("refresh_token") val refreshToken: String,
)

data class SupabaseRecoverRequest(
    val email: String,
)

data class SupabaseResendRequest(
    val type: String = "signup",
    val email: String,
)

data class SupabaseVerifyOtpRequest(
    val type: String = "signup",
    val email: String,
    val token: String,
)

data class SupabaseUpdatePasswordRequest(
    val password: String,
)

data class SupabaseIdentityDto(
    @SerializedName("id") val id: String? = null,
    @SerializedName("provider") val provider: String? = null,
)

data class SupabaseUserDto(
    val id: String,
    val email: String? = null,
    @SerializedName("email_confirmed_at") val emailConfirmedAt: String? = null,
    @SerializedName("identities") val identities: List<SupabaseIdentityDto>? = null,
)

data class SupabaseTokenResponse(
    @SerializedName("access_token") val accessToken: String? = null,
    @SerializedName("refresh_token") val refreshToken: String? = null,
    @SerializedName("expires_in") val expiresIn: Long = 3600L,
    val user: SupabaseUserDto? = null,
    @SerializedName("identities") val identities: List<SupabaseIdentityDto>? = null,
)

// --- FastAPI Backend DTOs ---

data class AuthMeDto(
    @SerializedName("user_id") val userId: String,
    val email: String? = null,
    val role: String = "farmer",
    @SerializedName("is_active") val isActive: Boolean = true,
    @SerializedName("preferred_language") val preferredLanguage: String = "en",
    @SerializedName("full_name") val fullName: String? = null,
    val phone: String? = null,
    val district: String? = null,
    val state: String? = null,
    @SerializedName("android_verified") val androidVerified: Boolean = false,
    @SerializedName("profile_exists") val profileExists: Boolean = false,
)

data class AndroidDirectSignupRequest(
    @SerializedName("full_name") val fullName: String,
    val email: String,
    @SerializedName("mobile_number") val mobileNumber: String,
    val password: String,
    @SerializedName("preferred_language") val preferredLanguage: String = "mr",
)

data class AndroidDirectAuthResponse(
    @SerializedName("user_id") val userId: String? = null,
    val email: String? = null,
    @SerializedName("access_token") val accessToken: String? = null,
    @SerializedName("refresh_token") val refreshToken: String? = null,
    @SerializedName("expires_in") val expiresIn: Long = 3600L,
)

data class ProfileDto(
    val id: String,
    @SerializedName("full_name") val fullName: String,
    val phone: String? = null,
    @SerializedName("preferred_language") val preferredLanguage: String = "en",
    val role: String = "farmer",
    val district: String? = null,
    val state: String? = null,
    @SerializedName("is_active") val isActive: Boolean = true,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
)

data class ProfileUpdateRequest(
    @SerializedName("full_name") val fullName: String? = null,
    val phone: String? = null,
    @SerializedName("preferred_language") val preferredLanguage: String? = null,
    val district: String? = null,
    val state: String? = null,
)

data class FarmDto(
    val id: String,
    @SerializedName("owner_id") val ownerId: String,
    val name: String,
    val village: String? = null,
    val district: String? = null,
    val state: String? = null,
    @SerializedName("approximate_location") val approximateLocation: String? = null,
    val area: Double? = null,
    @SerializedName("area_unit") val areaUnit: String = "acre",
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
)

data class FarmWriteRequest(
    val name: String,
    val village: String? = null,
    val district: String? = null,
    val state: String? = null,
    @SerializedName("approximate_location") val approximateLocation: String? = null,
    val area: Double? = null,
    @SerializedName("area_unit") val areaUnit: String = "acre",
)

data class PlotDto(
    val id: String,
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("owner_id") val ownerId: String,
    val name: String,
    val area: Double? = null,
    @SerializedName("area_unit") val areaUnit: String = "acre",
    @SerializedName("soil_type") val soilType: String? = null,
    @SerializedName("irrigation_type") val irrigationType: String? = null,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
)

data class PlotWriteRequest(
    val name: String,
    val area: Double? = null,
    @SerializedName("area_unit") val areaUnit: String = "acre",
    @SerializedName("soil_type") val soilType: String? = null,
    @SerializedName("irrigation_type") val irrigationType: String? = null,
)

data class CropDto(
    val id: String,
    @SerializedName("plot_id") val plotId: String,
    @SerializedName("owner_id") val ownerId: String,
    @SerializedName("crop_name") val cropName: String,
    val variety: String? = null,
    @SerializedName("sowing_date") val sowingDate: String? = null,
    @SerializedName("current_stage") val currentStage: String? = null,
    val status: String = "active",
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
)

data class CropWriteRequest(
    @SerializedName("crop_name") val cropName: String,
    val variety: String? = null,
    @SerializedName("sowing_date") val sowingDate: String? = null,
    @SerializedName("current_stage") val currentStage: String? = null,
    val status: String = "active",
)

// --- AI Scan DTOs ---

data class ImageQualityDto(
    @SerializedName("is_acceptable") val isAcceptable: Boolean,
    val width: Int,
    val height: Int,
    @SerializedName("blur_score") val blurScore: Double,
    @SerializedName("mean_brightness") val meanBrightness: Double,
    @SerializedName("overexposed_ratio") val overexposedRatio: Double = 0.0,
    @SerializedName("vegetation_ratio") val vegetationRatio: Double = 0.0,
    val issues: List<String> = emptyList(),
    val guidance: List<String> = emptyList(),
)

data class DiseaseAdvisoryDto(
    @SerializedName("crop_name") val cropName: String,
    @SerializedName("disease_name") val diseaseName: String,
    val symptoms: String,
    val prevention: String? = null,
    val advisory: String? = null,
    @SerializedName("safety_note") val safetyNote: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("reviewed_by") val reviewedBy: String? = null,
    @SerializedName("reviewed_at") val reviewedAt: String? = null,
)

data class ChemicalGuidanceDto(
    val applicable: Boolean = false,
    val note: String = "",
    @SerializedName("active_ingredient") val activeIngredient: String? = null,
    val purpose: String? = null,
    @SerializedName("application_method") val applicationMethod: String? = null,
    @SerializedName("safety_precautions") val safetyPrecautions: List<String> = emptyList(),
    @SerializedName("expert_consultation_advice") val expertConsultationAdvice: String = "",
)

data class NextActionPlanDto(
    val immediate: List<String> = emptyList(),
    @SerializedName("next_3_days") val next3Days: List<String> = emptyList(),
    @SerializedName("next_7_days") val next7Days: List<String> = emptyList(),
    @SerializedName("follow_up") val followUp: String = "",
)

data class DetailedReportDto(
    val language: String = "en",
    @SerializedName("localized_title") val localizedTitle: String = "",
    @SerializedName("scientific_name") val scientificName: String? = null,
    val category: String = "",
    @SerializedName("severity_level") val severityLevel: String = "unknown",
    @SerializedName("severity_reason") val severityReason: String = "",
    @SerializedName("affected_part") val affectedPart: String = "",
    val summary: String = "",
    @SerializedName("confidence_explanation") val confidenceExplanation: String = "",
    @SerializedName("requires_expert_confirmation") val requiresExpertConfirmation: Boolean = true,
    @SerializedName("problem_overview") val problemOverview: String = "",
    val symptoms: List<String> = emptyList(),
    @SerializedName("early_signs") val earlySigns: List<String> = emptyList(),
    @SerializedName("progression_signs") val progressionSigns: List<String> = emptyList(),
    @SerializedName("possible_causes") val possibleCauses: List<String> = emptyList(),
    @SerializedName("crop_impact") val cropImpact: List<String> = emptyList(),
    @SerializedName("immediate_actions") val immediateActions: List<String> = emptyList(),
    @SerializedName("organic_treatments") val organicTreatments: List<String> = emptyList(),
    @SerializedName("chemical_guidance") val chemicalGuidance: ChemicalGuidanceDto? = null,
    @SerializedName("next_action_plan") val nextActionPlan: NextActionPlanDto? = null,
    @SerializedName("safety_disclaimer") val safetyDisclaimer: String = "",
)

data class ScanChatMessageDto(
    val id: String,
    val role: String,
    val message: String,
    val language: String = "en",
    @SerializedName("created_at") val createdAt: String,
)

data class ScanShareInfoDto(
    val active: Boolean = false,
    @SerializedName("expires_at") val expiresAt: String? = null,
)

data class ScanReportDto(
    val id: String,
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("plot_id") val plotId: String? = null,
    @SerializedName("crop_id") val cropId: String? = null,
    @SerializedName("crop_name") val cropName: String? = null,
    @SerializedName("predicted_issue") val predictedIssue: String,
    val confidence: Double? = null,
    @SerializedName("is_low_confidence") val isLowConfidence: Boolean = true,
    @SerializedName("model_ready") val modelReady: Boolean = false,
    @SerializedName("model_version") val modelVersion: String,
    @SerializedName("review_status") val reviewStatus: String,
    val limitations: String,
    @SerializedName("farmer_notes") val farmerNotes: String? = null,
    @SerializedName("signed_image_url") val signedImageUrl: String? = null,
    val quality: ImageQualityDto? = null,
    val advisory: DiseaseAdvisoryDto? = null,
    @SerializedName("detailed_report") val detailedReport: DetailedReportDto? = null,
    @SerializedName("action_checklist") val actionChecklist: Map<String, Boolean> = emptyMap(),
    @SerializedName("chat_history") val chatHistory: List<ScanChatMessageDto> = emptyList(),
    @SerializedName("share_info") val shareInfo: ScanShareInfoDto? = null,
    @SerializedName("created_at") val createdAt: String,
)

data class ChecklistUpdateRequest(
    @SerializedName("item_id") val itemId: String,
    val completed: Boolean,
)

data class ChecklistUpdateResponseDto(
    @SerializedName("scan_id") val scanId: String,
    @SerializedName("action_checklist") val actionChecklist: Map<String, Boolean> = emptyMap(),
)

data class ScanChatRequest(
    val message: String,
    val language: String,
)

data class ScanChatResponseDto(
    @SerializedName("scan_id") val scanId: String,
    val reply: ScanChatMessageDto? = null,
    val messages: List<ScanChatMessageDto> = emptyList(),
)

data class ScanShareRequest(
    val language: String,
)

data class ScanShareResponseDto(
    @SerializedName("scan_id") val scanId: String,
    @SerializedName("share_url") val shareUrl: String,
    val token: String,
    @SerializedName("expires_at") val expiresAt: String,
)

data class HealthDto(
    val status: String,
    val service: String? = null,
    val version: String? = null,
    val database: String? = null,
    @SerializedName("supabase_auth") val supabaseAuth: String? = null,
    @SerializedName("ai_model") val aiModel: String? = null,
    @SerializedName("model_version") val modelVersion: String? = null,
)

data class ScanFeedbackRequest(
    @SerializedName("feedback_type") val feedbackType: String,
    val comment: String? = null,
)
