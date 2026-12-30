package com.cropdoctor.ai.domain.model

enum class SyncStatus {
    SYNCED,
    PENDING,
    FAILED,
}

enum class AppLanguage(val code: String) {
    ENGLISH("en"),
    HINDI("hi"),
    MARATHI("mr");

    companion object {
        fun fromCode(code: String?): AppLanguage =
            entries.firstOrNull { it.code.equals(code, ignoreCase = true) } ?: ENGLISH
    }
}

data class UserSession(
    val accessToken: String,
    val refreshToken: String,
    val userId: String,
    val email: String?,
    val expiresAtEpochSeconds: Long,
) {
    fun isExpired(nowEpochSeconds: Long = System.currentTimeMillis() / 1000L): Boolean =
        expiresAtEpochSeconds <= nowEpochSeconds + 30L
}

data class FarmerProfile(
    val id: String,
    val fullName: String,
    val email: String?,
    val phone: String?,
    val preferredLanguage: String,
    val role: String,
    val district: String?,
    val state: String?,
    val isActive: Boolean,
)

data class Farm(
    val id: String,
    val ownerId: String,
    val name: String,
    val village: String?,
    val district: String?,
    val state: String?,
    val approximateLocation: String?,
    val area: Double?,
    val areaUnit: String,
    val syncStatus: SyncStatus = SyncStatus.SYNCED,
)

data class Plot(
    val id: String,
    val farmId: String,
    val ownerId: String,
    val name: String,
    val area: Double?,
    val areaUnit: String,
    val soilType: String?,
    val irrigationType: String?,
    val syncStatus: SyncStatus = SyncStatus.SYNCED,
)

data class Crop(
    val id: String,
    val plotId: String,
    val ownerId: String,
    val cropName: String,
    val variety: String?,
    val sowingDate: String?,
    val currentStage: String?,
    val status: String,
    val syncStatus: SyncStatus = SyncStatus.SYNCED,
)
