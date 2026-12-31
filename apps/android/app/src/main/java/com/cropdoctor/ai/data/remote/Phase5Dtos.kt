package com.cropdoctor.ai.data.remote

import com.google.gson.annotations.SerializedName

data class LabelCountDto(val label: String, val count: Int)
data class CategoryAmountDto(val category: String, val total: Double)

data class ReportsOverviewDto(
    @SerializedName("total_farms") val totalFarms: Int,
    @SerializedName("total_plots") val totalPlots: Int,
    @SerializedName("total_crops") val totalCrops: Int,
    @SerializedName("total_scans") val totalScans: Int,
    @SerializedName("pending_follow_ups") val pendingFollowUps: Int,
    @SerializedName("total_expenses") val totalExpenses: Double,
    val currency: String = "INR",
    @SerializedName("scans_by_farm") val scansByFarm: List<LabelCountDto> = emptyList(),
    @SerializedName("scans_by_crop") val scansByCrop: List<LabelCountDto> = emptyList(),
    @SerializedName("expenses_by_category") val expensesByCategory: List<CategoryAmountDto> = emptyList(),
)

data class TimelineEventDto(
    @SerializedName("event_type") val eventType: String,
    val title: String,
    val timestamp: String,
    val description: String? = null,
    @SerializedName("record_id") val recordId: String,
)

data class CropHealthTimelineDto(
    @SerializedName("crop_id") val cropId: String,
    @SerializedName("crop_name") val cropName: String,
    val variety: String? = null,
    val status: String,
    @SerializedName("total_scans") val totalScans: Int,
    @SerializedName("total_follow_ups") val totalFollowUps: Int,
    @SerializedName("total_diary_entries") val totalDiaryEntries: Int,
    @SerializedName("total_expenses") val totalExpenses: Double,
    val events: List<TimelineEventDto> = emptyList(),
)

data class AdvisoryItemDto(
    val id: String,
    @SerializedName("crop_name") val cropName: String,
    @SerializedName("disease_name") val diseaseName: String,
    val title: String,
    val symptoms: String,
    val prevention: String? = null,
    val content: String,
    @SerializedName("safety_note") val safetyNote: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("reviewed_by") val reviewedBy: String? = null,
    @SerializedName("updated_at") val updatedAt: String,
)

data class PublicAnnouncementDto(
    val id: String,
    val slug: String,
    val title: String,
    @SerializedName("short_description") val shortDescription: String,
    @SerializedName("full_description") val fullDescription: String,
    val category: String? = null,
    val language: String,
    val priority: String = "normal",
    @SerializedName("cta_text") val ctaText: String? = null,
    @SerializedName("cta_url") val ctaUrl: String? = null,
    @SerializedName("published_at") val publishedAt: String? = null,
)

data class PublicAnnouncementListDto(
    val total: Int = 0,
    val items: List<PublicAnnouncementDto> = emptyList(),
)

data class FollowUpDto(
    val id: String,
    @SerializedName("crop_id") val cropId: String,
    @SerializedName("scan_id") val scanId: String? = null,
    val notes: String? = null,
    @SerializedName("observed_status") val observedStatus: String,
    @SerializedName("created_at") val createdAt: String,
)

data class FollowUpCreateRequest(
    @SerializedName("crop_id") val cropId: String,
    val notes: String? = null,
    @SerializedName("observed_status") val observedStatus: String = "monitoring",
)

data class FollowUpUpdateRequest(
    val notes: String? = null,
    @SerializedName("observed_status") val observedStatus: String? = null,
)

data class DiaryDto(
    val id: String,
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("plot_id") val plotId: String? = null,
    @SerializedName("crop_id") val cropId: String? = null,
    @SerializedName("activity_type") val activityType: String,
    val notes: String? = null,
    @SerializedName("activity_date") val activityDate: String,
)

data class DiaryCreateRequest(
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("crop_id") val cropId: String? = null,
    @SerializedName("activity_type") val activityType: String,
    val notes: String? = null,
    @SerializedName("activity_date") val activityDate: String,
)

data class DiaryUpdateRequest(
    @SerializedName("activity_type") val activityType: String? = null,
    val notes: String? = null,
    @SerializedName("activity_date") val activityDate: String? = null,
)

data class ExpenseDto(
    val id: String,
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("crop_id") val cropId: String? = null,
    val category: String,
    val amount: Double,
    val currency: String = "INR",
    @SerializedName("expense_date") val expenseDate: String,
    val notes: String? = null,
)

data class ExpenseCreateRequest(
    @SerializedName("farm_id") val farmId: String,
    @SerializedName("crop_id") val cropId: String? = null,
    val category: String,
    val amount: Double,
    val currency: String = "INR",
    @SerializedName("expense_date") val expenseDate: String,
    val notes: String? = null,
)

data class ExpenseUpdateRequest(
    val category: String? = null,
    val amount: Double? = null,
    @SerializedName("expense_date") val expenseDate: String? = null,
    val notes: String? = null,
)

data class CropExpenseSummaryDto(
    @SerializedName("crop_name") val cropName: String,
    @SerializedName("total_expense") val totalExpense: Double,
)

data class WeatherSnapshotDto(
    val available: Boolean = false,
    val provider: String = "open-meteo",
    @SerializedName("location_label") val locationLabel: String? = null,
    @SerializedName("temperature_c") val temperatureC: Double? = null,
    @SerializedName("humidity_pct") val humidityPct: Double? = null,
    @SerializedName("precipitation_mm") val precipitationMm: Double? = null,
    @SerializedName("wind_kmh") val windKmh: Double? = null,
    @SerializedName("fetched_at") val fetchedAt: String? = null,
    val reason: String? = null,
)

data class CropLifecycleRecommendationDto(
    @SerializedName("crop_id") val cropId: String? = null,
    @SerializedName("crop_name") val cropName: String,
    val stage: String? = null,
    val category: String,
    val title: String,
    val guidance: String,
    @SerializedName("uncertainty_note") val uncertaintyNote: String,
)

data class IntelligenceOverviewDto(
    @SerializedName("total_farm_area") val totalFarmArea: Double = 0.0,
    @SerializedName("area_unit_summary") val areaUnitSummary: String = "acre",
    @SerializedName("active_crops_count") val activeCropsCount: Int = 0,
    @SerializedName("total_expenses") val totalExpenses: Double = 0.0,
    @SerializedName("total_income") val totalIncome: Double = 0.0,
    @SerializedName("net_balance") val netBalance: Double = 0.0,
    val currency: String = "INR",
    @SerializedName("crop_wise_expenses") val cropWiseExpenses: List<CropExpenseSummaryDto> = emptyList(),
    val weather: WeatherSnapshotDto = WeatherSnapshotDto(),
    val recommendations: List<CropLifecycleRecommendationDto> = emptyList(),
)

data class CropProfitabilityDto(
    @SerializedName("crop_id") val cropId: String? = null,
    @SerializedName("crop_name") val cropName: String,
    val income: Double = 0.0,
    val expenses: Double = 0.0,
    @SerializedName("net_profit") val netProfit: Double = 0.0,
)

data class FinanceSummaryDto(
    @SerializedName("total_income") val totalIncome: Double = 0.0,
    @SerializedName("total_expenses") val totalExpenses: Double = 0.0,
    @SerializedName("net_balance") val netBalance: Double = 0.0,
    val currency: String = "INR",
    @SerializedName("crop_profitability") val cropProfitability: List<CropProfitabilityDto> = emptyList(),
)

data class CalendarEventDto(
    val id: String,
    @SerializedName("event_date") val eventDate: String,
    @SerializedName("event_type") val eventType: String,
    val title: String,
    @SerializedName("crop_name") val cropName: String? = null,
    val notes: String? = null,
)

data class CalendarResponseDto(
    val total: Int = 0,
    val events: List<CalendarEventDto> = emptyList(),
)
