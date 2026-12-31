package com.cropdoctor.ai.data.repository

import com.cropdoctor.ai.core.cache.UserScopedCache
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.data.local.CachedProfileDao
import com.cropdoctor.ai.data.local.CachedProfileEntity
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.ProfileUpdateRequest
import com.cropdoctor.ai.domain.model.FarmerProfile
import com.google.gson.Gson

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
    private val cachedProfileDao: CachedProfileDao? = null,
) : ProfileRepository {
    private val gson = Gson()

    override suspend fun getProfile(): ApiResult<FarmerProfile> {
        val uid = userIdProvider()
        val loader: suspend () -> ApiResult<FarmerProfile> = {
            try {
                val me = api.getAuthMe()
                val dto = if (!me.profileExists) {
                    api.updateProfile(
                        ProfileUpdateRequest(
                            fullName = me.fullName?.takeIf { it.isNotBlank() } ?: "Farmer",
                            phone = me.phone,
                            preferredLanguage = me.preferredLanguage,
                        ),
                    )
                } else {
                    api.getProfile()
                }
                val profile = FarmerProfile(
                    id = dto.id,
                    fullName = dto.fullName,
                    email = me.email,
                    phone = dto.phone,
                    preferredLanguage = dto.preferredLanguage,
                    role = dto.role,
                    district = dto.district,
                    state = dto.state,
                    isActive = dto.isActive,
                )
                if (uid != "anonymous" && uid != "default") {
                    cachedProfileDao?.upsert(
                        CachedProfileEntity(
                            userId = uid,
                            payloadJson = gson.toJson(profile),
                        ),
                    )
                }
                ApiResult.Success(profile)
            } catch (t: Throwable) {
                val err = ErrorParser.fromThrowable(t)
                val roomCached = if (!err.isUnauthorized && uid != "anonymous" && uid != "default") {
                    cachedProfileDao?.getByUserId(uid)?.let {
                        runCatching { gson.fromJson(it.payloadJson, FarmerProfile::class.java) }.getOrNull()
                    }
                } else {
                    null
                }
                if (roomCached != null) ApiResult.Success(roomCached) else err
            }
        }
        val activeCache = cache ?: return loader()
        return activeCache.getOrFetch(
            userId = uid,
            key = "profile",
            ttlMs = 24 * 60 * 60_000L,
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
