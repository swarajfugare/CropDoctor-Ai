package com.cropdoctor.ai.domain.model

data class LabelCount(val label: String, val count: Int)
data class CategoryAmount(val category: String, val total: Double)

data class AnnouncementItem(
    val id: String,
    val slug: String,
    val title: String,
    val shortDescription: String,
    val fullDescription: String,
    val category: String?,
    val language: String,
    val priority: String,
    val ctaText: String?,
    val ctaUrl: String?,
    val publishedAt: String?,
)

data class ReportsOverview(
    val totalFarms: Int,
    val totalPlots: Int,
    val totalCrops: Int,
    val totalScans: Int,
    val pendingFollowUps: Int,
    val totalExpenses: Double,
    val currency: String = "INR",
    val scansByFarm: List<LabelCount> = emptyList(),
    val scansByCrop: List<LabelCount> = emptyList(),
    val expensesByCategory: List<CategoryAmount> = emptyList(),
)

data class TimelineEventItem(
    val eventType: String,
    val title: String,
    val timestamp: String,
    val description: String?,
    val recordId: String,
)

data class CropHealthTimeline(
    val cropId: String,
    val cropName: String,
    val variety: String?,
    val status: String,
    val totalScans: Int,
    val totalFollowUps: Int,
    val totalDiaryEntries: Int,
    val totalExpenses: Double,
    val events: List<TimelineEventItem>,
)

data class AdvisoryItem(
    val id: String,
    val cropName: String,
    val diseaseName: String,
    val title: String,
    val symptoms: String,
    val prevention: String?,
    val content: String,
    val safetyNote: String?,
    val sourceUrl: String?,
    val reviewedBy: String?,
    val updatedAt: String,
)

data class FollowUpItem(
    val id: String,
    val cropId: String,
    val scanId: String?,
    val notes: String?,
    val observedStatus: String,
    val createdAt: String,
)

data class DiaryEntryItem(
    val id: String,
    val farmId: String,
    val plotId: String?,
    val cropId: String?,
    val activityType: String,
    val notes: String?,
    val activityDate: String,
)

data class ExpenseItem(
    val id: String,
    val farmId: String,
    val cropId: String?,
    val category: String,
    val amount: Double,
    val currency: String,
    val expenseDate: String,
    val notes: String?,
)

data class WeatherSnapshot(
    val available: Boolean,
    val provider: String,
    val locationLabel: String?,
    val temperatureC: Double?,
    val humidityPct: Double?,
    val windKmh: Double?,
    val fetchedAt: String?,
    val reason: String?,
)

data class CropLifecycleRecommendation(
    val cropName: String,
    val category: String,
    val title: String,
    val guidance: String,
    val uncertaintyNote: String,
)

data class IntelligenceOverview(
    val totalFarmArea: Double,
    val areaUnitSummary: String,
    val activeCropsCount: Int,
    val totalExpenses: Double,
    val totalIncome: Double,
    val netBalance: Double,
    val currency: String,
    val weather: WeatherSnapshot,
    val recommendations: List<CropLifecycleRecommendation>,
)

data class CropProfitabilityItem(
    val cropName: String,
    val income: Double,
    val expenses: Double,
    val netProfit: Double,
)

data class FinanceSummary(
    val totalIncome: Double,
    val totalExpenses: Double,
    val netBalance: Double,
    val currency: String,
    val cropProfitability: List<CropProfitabilityItem>,
)

data class CalendarEventItem(
    val id: String,
    val eventDate: String,
    val eventType: String,
    val title: String,
    val cropName: String?,
    val notes: String?,
)
