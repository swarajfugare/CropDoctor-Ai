package com.cropdoctor.ai.data.repository

import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.network.ErrorParser
import com.cropdoctor.ai.data.local.CropDao
import com.cropdoctor.ai.data.local.CropEntity
import com.cropdoctor.ai.data.local.FarmDao
import com.cropdoctor.ai.data.local.FarmEntity
import com.cropdoctor.ai.data.local.PlotDao
import com.cropdoctor.ai.data.local.PlotEntity
import com.cropdoctor.ai.data.local.SyncQueueDao
import com.cropdoctor.ai.data.remote.CropDoctorApi
import com.cropdoctor.ai.data.remote.CropDto
import com.cropdoctor.ai.data.remote.CropWriteRequest
import com.cropdoctor.ai.data.remote.FarmDto
import com.cropdoctor.ai.data.remote.FarmWriteRequest
import com.cropdoctor.ai.data.remote.PlotDto
import com.cropdoctor.ai.data.remote.PlotWriteRequest
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot
import com.cropdoctor.ai.domain.model.SyncStatus
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

interface FarmRepository {
    fun observePendingSyncCount(): Flow<Int>
    suspend fun getCachedSummary(ownerId: String): Triple<Int, Int, Int>

    // Farms
    suspend fun refreshFarms(ownerId: String): ApiResult<List<Farm>>
    suspend fun getFarm(farmId: String): ApiResult<Farm>
    suspend fun createFarm(req: FarmWriteRequest): ApiResult<Farm>
    suspend fun updateFarm(farmId: String, req: FarmWriteRequest): ApiResult<Farm>
    suspend fun deleteFarm(farmId: String): ApiResult<Unit>

    // Plots
    suspend fun refreshPlots(farmId: String): ApiResult<List<Plot>>
    suspend fun createPlot(farmId: String, req: PlotWriteRequest): ApiResult<Plot>
    suspend fun updatePlot(plotId: String, req: PlotWriteRequest): ApiResult<Plot>
    suspend fun deletePlot(plotId: String): ApiResult<Unit>

    // Crops
    suspend fun refreshCrops(plotId: String): ApiResult<List<Crop>>
    suspend fun createCrop(plotId: String, req: CropWriteRequest): ApiResult<Crop>
    suspend fun updateCrop(cropId: String, req: CropWriteRequest): ApiResult<Crop>
    suspend fun deleteCrop(cropId: String): ApiResult<Unit>
}

class OfflineFirstFarmRepository(
    private val api: CropDoctorApi,
    private val farmDao: FarmDao,
    private val plotDao: PlotDao,
    private val cropDao: CropDao,
    private val syncQueueDao: SyncQueueDao,
) : FarmRepository {

    override fun observePendingSyncCount(): Flow<Int> = syncQueueDao.observePendingCount()

    override suspend fun getCachedSummary(ownerId: String): Triple<Int, Int, Int> {
        val farms = farmDao.getFarms(ownerId).size
        val plots = plotDao.getPlotsForOwner(ownerId).size
        val activeCrops = cropDao.getCropsForOwner(ownerId)
            .count { it.status.equals("active", ignoreCase = true) }
        return Triple(farms, plots, activeCrops)
    }

    override suspend fun refreshFarms(ownerId: String): ApiResult<List<Farm>> {
        return try {
            val remote = api.listFarms()
            farmDao.clearSyncedForOwner(ownerId)
            farmDao.upsertAll(remote.map { it.toEntity() })
            // Best-effort refresh of child plots & crops so Dashboard summary counts are accurate.
            for (farm in remote) {
                runCatching {
                    val plots = api.listPlots(farm.id)
                    plotDao.clearSyncedForFarm(farm.id)
                    plotDao.upsertAll(plots.map { it.toEntity() })
                    for (plot in plots) {
                        runCatching {
                            val crops = api.listCrops(plot.id)
                            cropDao.clearSyncedForPlot(plot.id)
                            cropDao.upsertAll(crops.map { it.toEntity() })
                        }
                    }
                }
            }
            ApiResult.Success(remote.map { it.toDomain() })
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val cached = farmDao.getFarms(ownerId).map { it.toDomain() }
                if (cached.isNotEmpty()) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun getFarm(farmId: String): ApiResult<Farm> {
        return try {
            val dto = api.getFarm(farmId)
            farmDao.upsert(dto.toEntity())
            ApiResult.Success(dto.toDomain())
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val cached = farmDao.getFarmById(farmId)?.toDomain()
                if (cached != null) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun createFarm(req: FarmWriteRequest): ApiResult<Farm> = try {
        val dto = api.createFarm(req)
        farmDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun updateFarm(farmId: String, req: FarmWriteRequest): ApiResult<Farm> = try {
        val dto = api.updateFarm(farmId, req)
        farmDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun deleteFarm(farmId: String): ApiResult<Unit> = try {
        val resp = api.deleteFarm(farmId)
        if (resp.isSuccessful || resp.code() == 204) {
            farmDao.deleteById(farmId)
            ApiResult.Success(Unit)
        } else {
            ApiResult.Error("Failed to delete farm (${resp.code()})", resp.code(), resp.code() == 401)
        }
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun refreshPlots(farmId: String): ApiResult<List<Plot>> {
        return try {
            val remote = api.listPlots(farmId)
            plotDao.clearSyncedForFarm(farmId)
            plotDao.upsertAll(remote.map { it.toEntity() })
            ApiResult.Success(remote.map { it.toDomain() })
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val cached = plotDao.getPlotsForFarm(farmId).map { it.toDomain() }
                if (cached.isNotEmpty()) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun createPlot(farmId: String, req: PlotWriteRequest): ApiResult<Plot> = try {
        val dto = api.createPlot(farmId, req)
        plotDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun updatePlot(plotId: String, req: PlotWriteRequest): ApiResult<Plot> = try {
        val dto = api.updatePlot(plotId, req)
        plotDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun deletePlot(plotId: String): ApiResult<Unit> = try {
        val resp = api.deletePlot(plotId)
        if (resp.isSuccessful || resp.code() == 204) {
            plotDao.deleteById(plotId)
            ApiResult.Success(Unit)
        } else {
            ApiResult.Error("Failed to delete plot (${resp.code()})", resp.code(), resp.code() == 401)
        }
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun refreshCrops(plotId: String): ApiResult<List<Crop>> {
        return try {
            val remote = api.listCrops(plotId)
            cropDao.clearSyncedForPlot(plotId)
            cropDao.upsertAll(remote.map { it.toEntity() })
            ApiResult.Success(remote.map { it.toDomain() })
        } catch (t: Throwable) {
            val err = ErrorParser.fromThrowable(t)
            if (err.isNetworkError) {
                val cached = cropDao.getCropsForPlot(plotId).map { it.toDomain() }
                if (cached.isNotEmpty()) return ApiResult.Success(cached)
            }
            err
        }
    }

    override suspend fun createCrop(plotId: String, req: CropWriteRequest): ApiResult<Crop> = try {
        val dto = api.createCrop(plotId, req)
        cropDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun updateCrop(cropId: String, req: CropWriteRequest): ApiResult<Crop> = try {
        val dto = api.updateCrop(cropId, req)
        cropDao.upsert(dto.toEntity())
        ApiResult.Success(dto.toDomain())
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    override suspend fun deleteCrop(cropId: String): ApiResult<Unit> = try {
        val resp = api.deleteCrop(cropId)
        if (resp.isSuccessful || resp.code() == 204) {
            cropDao.deleteById(cropId)
            ApiResult.Success(Unit)
        } else {
            ApiResult.Error("Failed to delete crop (${resp.code()})", resp.code(), resp.code() == 401)
        }
    } catch (t: Throwable) {
        ErrorParser.fromThrowable(t)
    }

    private fun FarmDto.toEntity() = FarmEntity(
        id = id,
        ownerId = ownerId,
        name = name,
        village = village,
        district = district,
        state = state,
        approximateLocation = approximateLocation,
        area = area,
        areaUnit = areaUnit,
        syncStatus = SyncStatus.SYNCED.name,
    )

    private fun FarmDto.toDomain() = Farm(
        id = id,
        ownerId = ownerId,
        name = name,
        village = village,
        district = district,
        state = state,
        approximateLocation = approximateLocation,
        area = area,
        areaUnit = areaUnit,
        syncStatus = SyncStatus.SYNCED,
    )

    private fun FarmEntity.toDomain() = Farm(
        id = id,
        ownerId = ownerId,
        name = name,
        village = village,
        district = district,
        state = state,
        approximateLocation = approximateLocation,
        area = area,
        areaUnit = areaUnit,
        syncStatus = runCatching { SyncStatus.valueOf(syncStatus) }.getOrDefault(SyncStatus.SYNCED),
    )

    private fun PlotDto.toEntity() = PlotEntity(
        id = id,
        farmId = farmId,
        ownerId = ownerId,
        name = name,
        area = area,
        areaUnit = areaUnit,
        soilType = soilType,
        irrigationType = irrigationType,
        syncStatus = SyncStatus.SYNCED.name,
    )

    private fun PlotDto.toDomain() = Plot(
        id = id,
        farmId = farmId,
        ownerId = ownerId,
        name = name,
        area = area,
        areaUnit = areaUnit,
        soilType = soilType,
        irrigationType = irrigationType,
        syncStatus = SyncStatus.SYNCED,
    )

    private fun PlotEntity.toDomain() = Plot(
        id = id,
        farmId = farmId,
        ownerId = ownerId,
        name = name,
        area = area,
        areaUnit = areaUnit,
        soilType = soilType,
        irrigationType = irrigationType,
        syncStatus = runCatching { SyncStatus.valueOf(syncStatus) }.getOrDefault(SyncStatus.SYNCED),
    )

    private fun CropDto.toEntity() = CropEntity(
        id = id,
        plotId = plotId,
        ownerId = ownerId,
        cropName = cropName,
        variety = variety,
        sowingDate = sowingDate,
        currentStage = currentStage,
        status = status,
        syncStatus = SyncStatus.SYNCED.name,
    )

    private fun CropDto.toDomain() = Crop(
        id = id,
        plotId = plotId,
        ownerId = ownerId,
        cropName = cropName,
        variety = variety,
        sowingDate = sowingDate,
        currentStage = currentStage,
        status = status,
        syncStatus = SyncStatus.SYNCED,
    )

    private fun CropEntity.toDomain() = Crop(
        id = id,
        plotId = plotId,
        ownerId = ownerId,
        cropName = cropName,
        variety = variety,
        sowingDate = sowingDate,
        currentStage = currentStage,
        status = status,
        syncStatus = runCatching { SyncStatus.valueOf(syncStatus) }.getOrDefault(SyncStatus.SYNCED),
    )
}
