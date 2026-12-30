package com.cropdoctor.ai.farm

import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.data.remote.CropWriteRequest
import com.cropdoctor.ai.data.remote.FarmWriteRequest
import com.cropdoctor.ai.data.remote.PlotWriteRequest
import com.cropdoctor.ai.data.repository.FarmRepository
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class FarmViewModelTest {

    private val testDispatcher = StandardTestDispatcher()

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private class FakeFarmRepository : FarmRepository {
        val farms = mutableListOf<Farm>()
        val plots = mutableListOf<Plot>()
        val crops = mutableListOf<Crop>()
        var forceUnauthorized = false

        override fun observePendingSyncCount(): Flow<Int> = flowOf(0)

        override suspend fun getCachedSummary(ownerId: String): Triple<Int, Int, Int> =
            Triple(
                farms.count { it.ownerId == ownerId },
                plots.count { it.ownerId == ownerId },
                crops.count { it.ownerId == ownerId && it.status == "active" },
            )

        override suspend fun refreshFarms(ownerId: String): ApiResult<List<Farm>> =
            if (forceUnauthorized) ApiResult.Error("Unauthorized", 401, isUnauthorized = true)
            else ApiResult.Success(farms.filter { it.ownerId == ownerId })

        override suspend fun getFarm(farmId: String): ApiResult<Farm> =
            farms.firstOrNull { it.id == farmId }?.let { ApiResult.Success(it) }
                ?: ApiResult.Error("Not found", 404)

        override suspend fun createFarm(req: FarmWriteRequest): ApiResult<Farm> {
            val f = Farm("f-${farms.size + 1}", "owner-1", req.name, req.village, req.district, req.state, req.approximateLocation, req.area, req.areaUnit)
            farms.add(f)
            return ApiResult.Success(f)
        }

        override suspend fun updateFarm(farmId: String, req: FarmWriteRequest): ApiResult<Farm> {
            val idx = farms.indexOfFirst { it.id == farmId }
            if (idx < 0) return ApiResult.Error("Not found", 404)
            val updated = farms[idx].copy(name = req.name, area = req.area, areaUnit = req.areaUnit)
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
            val p = Plot("p-${plots.size + 1}", farmId, "owner-1", req.name, req.area, req.areaUnit, req.soilType, req.irrigationType)
            plots.add(p)
            return ApiResult.Success(p)
        }

        override suspend fun updatePlot(plotId: String, req: PlotWriteRequest): ApiResult<Plot> {
            val idx = plots.indexOfFirst { it.id == plotId }
            if (idx < 0) return ApiResult.Error("Not found", 404)
            val updated = plots[idx].copy(name = req.name, area = req.area)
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
            val c = Crop("c-${crops.size + 1}", plotId, "owner-1", req.cropName, req.variety, req.sowingDate, req.currentStage, req.status)
            crops.add(c)
            return ApiResult.Success(c)
        }

        override suspend fun updateCrop(cropId: String, req: CropWriteRequest): ApiResult<Crop> {
            val idx = crops.indexOfFirst { it.id == cropId }
            if (idx < 0) return ApiResult.Error("Not found", 404)
            val updated = crops[idx].copy(cropName = req.cropName, status = req.status)
            crops[idx] = updated
            return ApiResult.Success(updated)
        }

        override suspend fun deleteCrop(cropId: String): ApiResult<Unit> {
            crops.removeAll { it.id == cropId }
            return ApiResult.Success(Unit)
        }
    }

    @Test
    fun farmPlotCropCrudAndValidationWork() = runTest {
        val repo = FakeFarmRepository()
        var unauthorizedTriggered = false
        val vm = FarmViewModel(repo, onUnauthorized = { unauthorizedTriggered = true })

        // Validation: blank farm name & invalid area
        vm.saveFarm("owner-1", null, "   ", "", "", "", "", "2.5", "acre") {}
        assertEquals("Farm name is required.", vm.uiState.value.errorMessage)
        vm.saveFarm("owner-1", null, "Green Farm", "", "", "", "", "-3", "acre") {}
        assertEquals("Area must be a valid non-negative number.", vm.uiState.value.errorMessage)

        // Create, update, delete farm
        var done = false
        vm.saveFarm("owner-1", null, "Green Farm", "Nashik", "Nashik", "MH", "", "4.0", "acre") { done = true }
        advanceUntilIdle()
        assertTrue(done)
        assertEquals(1, vm.uiState.value.farms.size)
        val farmId = vm.uiState.value.farms.first().id

        vm.selectFarm(farmId)
        advanceUntilIdle()
        assertNotNull(vm.uiState.value.selectedFarm)

        // Plot validation & CRUD
        vm.savePlot(farmId, null, "", "1.0", "acre", "", "") {}
        assertEquals("Plot name is required.", vm.uiState.value.errorMessage)
        vm.savePlot(farmId, null, "North Plot", "1.5", "acre", "Black", "Drip") {}
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.plots.size)
        assertEquals(1, vm.uiState.value.totalPlots)
        val plot = vm.uiState.value.plots.first()

        // Crop validation & CRUD
        vm.selectPlot(plot)
        advanceUntilIdle()
        vm.saveCrop(plot.id, null, "", "", "", "", "active") {}
        assertEquals("Crop name is required.", vm.uiState.value.errorMessage)
        vm.saveCrop(plot.id, null, "Tomato", "Roma", "bad-date", "", "active") {}
        assertEquals("Sowing date must use YYYY-MM-DD format.", vm.uiState.value.errorMessage)

        vm.saveCrop(plot.id, null, "Tomato", "Roma", "2026-06-15", "Vegetative", "active") {}
        advanceUntilIdle()
        assertEquals(1, vm.uiState.value.crops.size)
        assertEquals(1, vm.uiState.value.activeCrops)

        val cropId = vm.uiState.value.crops.first().id
        vm.deleteCrop(plot.id, cropId)
        advanceUntilIdle()
        assertEquals(0, vm.uiState.value.crops.size)
        assertEquals(0, vm.uiState.value.activeCrops)

        vm.deletePlot(farmId, plot.id) {}
        advanceUntilIdle()
        assertNull(vm.uiState.value.selectedPlot)

        vm.deleteFarm("owner-1", farmId) {}
        advanceUntilIdle()
        assertEquals(0, vm.uiState.value.farms.size)

        // 401 unauthorized triggers session expiry callback
        repo.forceUnauthorized = true
        vm.loadFarms("owner-1")
        advanceUntilIdle()
        assertTrue(unauthorizedTriggered)
    }
}
