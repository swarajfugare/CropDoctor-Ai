package com.cropdoctor.ai.data.repository

import com.cropdoctor.ai.core.cache.UserScopedCache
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
    private val cache: UserScopedCache? = null,
    private val userIdProvider: () -> String = { "default" },
) : ProfileRepository {
    override suspend fun getProfile(): ApiResult<FarmerProfile> {
        val loader: suspend () -> ApiResult<FarmerProfile> = {
            try {
                val me = api.getAuthMe()
                if (!me.profileExists) {
                    ApiResult.Error(
                        message = "Farmer profile not initialized on server yet. Ask admin or complete setup.",
                        statusCode = 404,
                    )
                } else {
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
                }
            } catch (t: Throwable) {
                ErrorParser.fromThrowable(t)
            }
        }
        val activeCache = cache ?: return loader()
        return activeCache.getOrFetch(
            userId = userIdProvider(),
            key = "profile",
            ttlMs = 5 * 60_000L,
            allowStaleOnError = true,
            fetcher = loader,
        )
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
        val updated = FarmerProfile(
            id = dto.id,
            fullName = dto.fullName,
            email = me?.email,
            phone = dto.phone,
            preferredLanguage = dto.preferredLanguage,
            role = dto.role,
            district = dto.district,
            state = dto.state,
            isActive = dto.isActive,
        )
        cache?.put(userIdProvider(), "profile", updated, 5 * 60_000L)
        ApiResult.Success(updated)
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }
}
