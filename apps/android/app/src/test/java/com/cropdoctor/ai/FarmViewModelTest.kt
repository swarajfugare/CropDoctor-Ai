package com.cropdoctor.ai

import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.remote.CropWriteRequest
import com.cropdoctor.ai.data.remote.FarmWriteRequest
import com.cropdoctor.ai.data.remote.PlotWriteRequest
import com.cropdoctor.ai.data.repository.FarmRepository
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot
import com.cropdoctor.ai.farm.FarmViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class FarmViewModelTest {
    private val dispatcher = StandardTestDispatcher()

    private class FakeFarmRepo : FarmRepository {
        val farms = mutableListOf<Farm>()
        val plots = mutableListOf<Plot>()
        val crops = mutableListOf<Crop>()
        var triggerUnauthorized = false

        override fun observePendingSyncCount(): Flow<Int> = MutableStateFlow(0)
        override suspend fun getCachedSummary(ownerId: String): Triple<Int, Int, Int> =
            Triple(farms.size, plots.size, crops.count { it.status == "active" })

        override suspend fun refreshFarms(ownerId: String): ApiResult<List<Farm>> =
            if (triggerUnauthorized) ApiResult.Error("Expired", 401, true)
            else ApiResult.Success(farms.toList())

        override suspend fun getFarm(farmId: String): ApiResult<Farm> =
            farms.firstOrNull { it.id == farmId }?.let { ApiResult.Success(it) }
                ?: ApiResult.Error("Not found", 404)

        override suspend fun createFarm(req: FarmWriteRequest): ApiResult<Farm> {
            val f = Farm("farm-${farms.size + 1}", "owner-1", req.name, req.village, req.district, req.state, req.approximateLocation, req.area, req.areaUnit)
            farms.add(f)
            return ApiResult.Success(f)
        }

        override suspend fun updateFarm(farmId: String, req: FarmWriteRequest): ApiResult<Farm> {
            val idx = farms.indexOfFirst { it.id == farmId }
            val updated = farms[idx].copy(name = req.name)
            farms[idx] = updated
            return ApiResult.Success(updated)
        }

        override suspend fun deleteFarm(farmId: String): ApiResult<Unit> {
            farms.removeAll { it.id == farmId }
            return ApiResult.Success(Unit)
        }

        override suspend fun refreshPlots(farmId: String): ApiResult<List<Plot>> =
            ApiResult.Success(plots.filter { it.farmId == farmId })

        override suspend fun createPlot(farmId: String, req: PlotWriteRequest): ApiResult<Plot> {
            val p = Plot("plot-${plots.size + 1}", farmId, "owner-1", req.name, req.area, req.areaUnit, req.soilType, req.irrigationType)
            plots.add(p)
            return ApiResult.Success(p)
        }

        override suspend fun updatePlot(plotId: String, req: PlotWriteRequest): ApiResult<Plot> {
            val idx = plots.indexOfFirst { it.id == plotId }
            val updated = plots[idx].copy(name = req.name)
            plots[idx] = updated
            return ApiResult.Success(updated)
        }

        override suspend fun deletePlot(plotId: String): ApiResult<Unit> {
            plots.removeAll { it.id == plotId }
            return ApiResult.Success(Unit)
        }

        override suspend fun refreshCrops(plotId: String): ApiResult<List<Crop>> =
            ApiResult.Success(crops.filter { it.plotId == plotId })

        override suspend fun createCrop(plotId: String, req: CropWriteRequest): ApiResult<Crop> {
            val c = Crop("crop-${crops.size + 1}", plotId, "owner-1", req.cropName, req.variety, req.sowingDate, req.currentStage, req.status)
            crops.add(c)
            return ApiResult.Success(c)
        }

        override suspend fun updateCrop(cropId: String, req: CropWriteRequest): ApiResult<Crop> {
            val idx = crops.indexOfFirst { it.id == cropId }
            val updated = crops[idx].copy(cropName = req.cropName, status = req.status)
            crops[idx] = updated
            return ApiResult.Success(updated)
        }

        override suspend fun deleteCrop(cropId: String): ApiResult<Unit> {
            crops.removeAll { it.id == cropId }
            return ApiResult.Success(Unit)
        }
    }

    @Before
    fun setup() {
        Dispatchers.setMain(dispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun farmPlotCropCrudFlow() = runTest {
        val repo = FakeFarmRepo()
        val vm = FarmViewModel(repo, onUnauthorized = {})

        vm.saveFarm("owner-1", null, "Green Valley", "Khed", "Pune", "MH", "", "4.5", "acre") {}
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.farms.size)

        val farmId = vm.uiState.value.farms.first().id
        vm.savePlot(farmId, null, "Plot A", "1.5", "acre", "Black", "Drip") {}
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.plots.size)

        val plotId = vm.uiState.value.plots.first().id
        vm.saveCrop(plotId, null, "Tomato", "Hybrid", "2026-10-01", "Flowering", "active") {}
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.crops.size)

        val cropId = vm.uiState.value.crops.first().id
        vm.deleteCrop(plotId, cropId)
        advanceUntilIdle()
        assertTrue(vm.uiState.value.crops.isEmpty())
    }

    @Test
    fun unauthorizedTriggersSessionExpiredCallback() = runTest {
        val repo = FakeFarmRepo().apply { triggerUnauthorized = true }
        var expired = false
        val vm = FarmViewModel(repo, onUnauthorized = { expired = true })
        vm.loadFarms("owner-1")
        advanceUntilIdle()
        assertTrue(expired)
    }
}
