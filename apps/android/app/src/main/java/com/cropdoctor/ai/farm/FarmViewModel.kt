package com.cropdoctor.ai.farm

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.cropdoctor.ai.core.network.ApiResult
import com.cropdoctor.ai.core.util.Validators
import com.cropdoctor.ai.data.remote.CropWriteRequest
import com.cropdoctor.ai.data.remote.FarmWriteRequest
import com.cropdoctor.ai.data.remote.PlotWriteRequest
import com.cropdoctor.ai.data.repository.FarmRepository
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class FarmUiState(
    val isLoading: Boolean = false,
    val isSaving: Boolean = false,
    val farms: List<Farm> = emptyList(),
    val selectedFarm: Farm? = null,
    val plots: List<Plot> = emptyList(),
    val selectedPlot: Plot? = null,
    val crops: List<Crop> = emptyList(),
    val totalPlots: Int = 0,
    val activeCrops: Int = 0,
    val pendingSyncCount: Int = 0,
    val errorMessage: String? = null,
    val successMessage: String? = null,
)

class FarmViewModel(
    private val farmRepository: FarmRepository,
    private val onUnauthorized: () -> Unit,
) : ViewModel() {

    private val _uiState = MutableStateFlow(FarmUiState())
    val uiState: StateFlow<FarmUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            farmRepository.observePendingSyncCount().collect { count ->
                _uiState.update { it.copy(pendingSyncCount = count) }
            }
        }
    }

    fun clearMessages() {
        _uiState.update { it.copy(errorMessage = null, successMessage = null) }
    }

    fun loadFarms(ownerId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            when (val res = farmRepository.refreshFarms(ownerId)) {
                is ApiResult.Success -> {
                    val (_, cachedPlots, cachedActiveCrops) = farmRepository.getCachedSummary(ownerId)
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            farms = res.data,
                            totalPlots = cachedPlots,
                            activeCrops = cachedActiveCrops,
                        )
                    }
                }
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun selectFarm(farmId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null, plots = emptyList()) }
            when (val farmRes = farmRepository.getFarm(farmId)) {
                is ApiResult.Success -> {
                    _uiState.update { it.copy(selectedFarm = farmRes.data) }
                    loadPlots(farmId)
                }
                is ApiResult.Error -> handleError(farmRes)
            }
        }
    }

    fun loadPlots(farmId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            when (val res = farmRepository.refreshPlots(farmId)) {
                is ApiResult.Success -> {
                    val ownerId = _uiState.value.selectedFarm?.ownerId
                    val summary = ownerId?.let { farmRepository.getCachedSummary(it) }
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            plots = res.data,
                            totalPlots = summary?.second ?: it.totalPlots,
                            activeCrops = summary?.third ?: it.activeCrops,
                        )
                    }
                }
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun selectPlot(plot: Plot) {
        _uiState.update { it.copy(selectedPlot = plot, crops = emptyList()) }
        loadCrops(plot.id)
    }

    fun loadCrops(plotId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true, errorMessage = null) }
            when (val res = farmRepository.refreshCrops(plotId)) {
                is ApiResult.Success -> {
                    val ownerId = _uiState.value.selectedFarm?.ownerId ?: _uiState.value.selectedPlot?.ownerId
                    val summary = ownerId?.let { farmRepository.getCachedSummary(it) }
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            crops = res.data,
                            totalPlots = summary?.second ?: it.totalPlots,
                            activeCrops = summary?.third ?: it.activeCrops,
                        )
                    }
                }
                is ApiResult.Error -> handleError(res)
            }
        }
    }

    fun saveFarm(
        ownerId: String,
        farmId: String?,
        name: String,
        village: String,
        district: String,
        state: String,
        approxLocation: String,
        areaText: String,
        areaUnit: String,
        onDone: () -> Unit,
    ) {
        if (name.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Farm name is required.") }
            return
        }
        if (!Validators.isValidNonNegativeDecimal(areaText)) {
            _uiState.update { it.copy(errorMessage = "Area must be a valid non-negative number.") }
            return
        }
        val req = FarmWriteRequest(
            name = name.trim(),
            village = village.trim().ifBlank { null },
            district = district.trim().ifBlank { null },
            state = state.trim().ifBlank { null },
            approximateLocation = approxLocation.trim().ifBlank { null },
            area = Validators.parseDecimalOrNull(areaText),
            areaUnit = areaUnit,
        )
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            val res = if (farmId == null) farmRepository.createFarm(req)
            else farmRepository.updateFarm(farmId, req)
            when (res) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isSaving = false,
                            selectedFarm = if (it.selectedFarm?.id == res.data.id) res.data else it.selectedFarm,
                            successMessage = if (farmId == null) "Farm added." else "Farm updated.",
                        )
                    }
                    loadFarms(ownerId)
                    onDone()
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    fun deleteFarm(ownerId: String, farmId: String, onDone: () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            when (val res = farmRepository.deleteFarm(farmId)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(isSaving = false, selectedFarm = null, successMessage = "Farm deleted.")
                    }
                    loadFarms(ownerId)
                    onDone()
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    fun savePlot(
        farmId: String,
        plotId: String?,
        name: String,
        areaText: String,
        areaUnit: String,
        soilType: String,
        irrigationType: String,
        onDone: () -> Unit,
    ) {
        if (name.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Plot name is required.") }
            return
        }
        if (!Validators.isValidNonNegativeDecimal(areaText)) {
            _uiState.update { it.copy(errorMessage = "Area must be a valid non-negative number.") }
            return
        }
        val parsedArea = Validators.parseDecimalOrNull(areaText)
        val farmArea = _uiState.value.selectedFarm?.area
        val farmUnit = _uiState.value.selectedFarm?.areaUnit
        if (parsedArea != null && farmArea != null && farmUnit.equals(areaUnit, ignoreCase = true)) {
            val otherPlotsSum = _uiState.value.plots
                .filter { it.id != plotId && it.areaUnit.equals(areaUnit, ignoreCase = true) }
                .mapNotNull { it.area }
                .sum()
            if (otherPlotsSum + parsedArea > farmArea + 0.0001) {
                _uiState.update {
                    it.copy(errorMessage = "Total plot area (${String.format(java.util.Locale.getDefault(), "%.2f", otherPlotsSum + parsedArea)} $areaUnit) exceeds farm area ($farmArea $farmUnit).")
                }
                return
            }
        }
        val req = PlotWriteRequest(
            name = name.trim(),
            area = parsedArea,
            areaUnit = areaUnit,
            soilType = soilType.trim().ifBlank { null },
            irrigationType = irrigationType.trim().ifBlank { null },
        )
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            val res = if (plotId == null) farmRepository.createPlot(farmId, req)
            else farmRepository.updatePlot(plotId, req)
            when (res) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isSaving = false,
                            selectedPlot = if (it.selectedPlot?.id == res.data.id) res.data else it.selectedPlot,
                            successMessage = if (plotId == null) "Plot added." else "Plot updated.",
                        )
                    }
                    loadPlots(farmId)
                    onDone()
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    fun deletePlot(farmId: String, plotId: String, onDone: () -> Unit) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            when (val res = farmRepository.deletePlot(plotId)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(isSaving = false, selectedPlot = null, successMessage = "Plot deleted.")
                    }
                    loadPlots(farmId)
                    onDone()
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    fun saveCrop(
        plotId: String,
        cropId: String?,
        cropName: String,
        variety: String,
        sowingDate: String,
        stage: String,
        status: String,
        onDone: () -> Unit,
    ) {
        if (cropName.trim().isEmpty()) {
            _uiState.update { it.copy(errorMessage = "Crop name is required.") }
            return
        }
        if (!Validators.isValidOptionalDate(sowingDate)) {
            _uiState.update { it.copy(errorMessage = "Sowing date must use YYYY-MM-DD format.") }
            return
        }
        val req = CropWriteRequest(
            cropName = cropName.trim(),
            variety = variety.trim().ifBlank { null },
            sowingDate = sowingDate.trim().ifBlank { null },
            currentStage = stage.trim().ifBlank { null },
            status = status,
        )
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            val res = if (cropId == null) farmRepository.createCrop(plotId, req)
            else farmRepository.updateCrop(cropId, req)
            when (res) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isSaving = false,
                            successMessage = if (cropId == null) "Crop added." else "Crop updated.",
                        )
                    }
                    loadCrops(plotId)
                    onDone()
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    fun deleteCrop(plotId: String, cropId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isSaving = true, errorMessage = null, successMessage = null) }
            when (val res = farmRepository.deleteCrop(cropId)) {
                is ApiResult.Success -> {
                    _uiState.update { it.copy(isSaving = false, successMessage = "Crop deleted.") }
                    loadCrops(plotId)
                }
                is ApiResult.Error -> handleError(res, saving = true)
            }
        }
    }

    private fun handleError(error: ApiResult.Error, saving: Boolean = false) {
        if (error.isUnauthorized) {
            onUnauthorized()
            return
        }
        _uiState.update {
            it.copy(
                isLoading = if (saving) it.isLoading else false,
                isSaving = if (saving) false else it.isSaving,
                errorMessage = error.message,
            )
        }
    }
}
