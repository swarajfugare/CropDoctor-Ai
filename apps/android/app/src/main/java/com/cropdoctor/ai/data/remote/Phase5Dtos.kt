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
