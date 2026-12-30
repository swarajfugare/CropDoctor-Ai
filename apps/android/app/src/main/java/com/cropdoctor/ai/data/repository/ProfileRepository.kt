package com.cropdoctor.ai.data.repository

import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.ProfileUpdateRequest
import com.cropdoctor.ai.domain.model.FarmerProfile

interface ProfileRepository {
    suspend fun getProfile(): ApiResult<FarmerProfile>
    suspend fun updateProfile(
        fullName: String?,
        phone: String?,
        preferredLanguage: String?,
        district: String?,
        state: String?,
    ): ApiResult<FarmerProfile>
}

class RemoteProfileRepository(
    private val api: CropDoctorApi,
) : ProfileRepository {
    override suspend fun getProfile(): ApiResult<FarmerProfile> {
        return try {
            val me = api.getAuthMe()
            if (!me.profileExists) {
                return ApiResult.Error(
                    message = "Farmer profile not initialized on server yet. Ask admin or complete setup.",
                    statusCode = 404,
                )
            }
            val dto = api.getProfile()
            ApiResult.Success(
                FarmerProfile(
                    id = dto.id,
                    fullName = dto.fullName,
                    email = me.email,
                    phone = dto.phone,
                    preferredLanguage = dto.preferredLanguage,
                    role = dto.role,
                    district = dto.district,
                    state = dto.state,
                    isActive = dto.isActive,
                ),
            )
        } catch (t: Throwable) {
            ErrorParser.fromThrowable(t)
        }
    }

    override suspend fun updateProfile(
        fullName: String?,
        phone: String?,
        preferredLanguage: String?,
        district: String?,
        state: String?,
    ): ApiResult<FarmerProfile> = try {
        val dto = api.updateProfile(
            ProfileUpdateRequest(
                fullName = fullName?.trim()?.ifBlank { null },
                phone = phone?.trim()?.ifBlank { null },
                preferredLanguage = preferredLanguage?.trim()?.ifBlank { null },
                district = district?.trim()?.ifBlank { null },
                state = state?.trim()?.ifBlank { null },
            ),
        )
        val me = runCatching { api.getAuthMe() }.getOrNull()
        ApiResult.Success(
            FarmerProfile(
                id = dto.id,
                fullName = dto.fullName,
                email = me?.email,
                phone = dto.phone,
                preferredLanguage = dto.preferredLanguage,
                role = dto.role,
                district = dto.district,
                state = dto.state,
                isActive = dto.isActive,
            ),
        )
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }
}
