package com.cropdoctor.ai.farm

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.text.input.KeyboardType
import com.cropdoctor.ai.core.util.Validators
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.ConfirmDeleteDialog
import com.cropdoctor.ai.core.design.EmptyStateCard
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.ErrorRed
import com.cropdoctor.ai.core.design.FarmListSkeleton
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.PremiumSurfaceCard
import com.cropdoctor.ai.core.design.PremiumTopHeader
import com.cropdoctor.ai.core.design.SuccessBanner
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot

private val AREA_UNITS = listOf("acre", "hectare", "guntha", "bigha")
private val CROP_STATUSES = listOf("planned", "active", "harvested", "archived")

@Composable
fun FarmListScreen(
    uiState: FarmUiState,
    onRefresh: () -> Unit,
    onFarmClick: (Farm) -> Unit,
    onSaveFarm: (String?, String, String, String, String, String, String, String, () -> Unit) -> Unit,
    onDeleteFarm: (String, () -> Unit) -> Unit,
) {
    var editingFarm by remember { mutableStateOf<Farm?>(null) }
    var showAddDialog by remember { mutableStateOf(false) }
    var deletingFarm by remember { mutableStateOf<Farm?>(null) }
    var searchQuery by rememberSaveable { mutableStateOf("") }

    val filteredFarms = remember(uiState.farms, searchQuery) {
        val q = searchQuery.trim().lowercase()
        if (q.isEmpty()) uiState.farms
        else uiState.farms.filter { f ->
            f.name.lowercase().contains(q) ||
                (f.village?.lowercase()?.contains(q) == true) ||
                (f.district?.lowercase()?.contains(q) == true) ||
                (f.state?.lowercase()?.contains(q) == true)
        }
    }

    Scaffold(
        containerColor = BackgroundSoft,
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddDialog = true },
                containerColor = GreenPrimary,
                contentColor = Color.White,
            ) {
                Icon(Icons.Rounded.Add, contentDescription = stringResource(R.string.add_farm))
            }
        },
    ) { padding ->
        if (uiState.isLoading && uiState.farms.isEmpty()) {
            FarmListSkeleton(modifier = Modifier.padding(padding))
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding),
                contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                item(key = "farm_header") {
                    PremiumTopHeader(
                        title = stringResource(R.string.farms_title),
                        subtitle = "${uiState.farms.size} ${stringResource(R.string.dashboard_farms)} • ${uiState.totalPlots} ${stringResource(R.string.dashboard_plots)} • ${uiState.activeCrops} ${stringResource(R.string.dashboard_active_crops)}",
                        trailing = {
                            Surface(
                                shape = CircleShape,
                                color = SurfaceWhite,
                                border = BorderStroke(1.dp, OutlineSoft),
                            ) {
                                IconButton(onClick = onRefresh, modifier = Modifier.size(40.dp)) {
                                    Icon(Icons.Rounded.Refresh, contentDescription = stringResource(R.string.refresh), tint = GreenPrimary)
                                }
                            }
                        },
                    )
                }
                if (uiState.farms.isNotEmpty()) {
                    item(key = "farm_summary_strip") {
                        val totalArea = remember(uiState.farms) { uiState.farms.mapNotNull { it.area }.sum() }
                        val areaUnit = uiState.farms.firstOrNull()?.areaUnit ?: "acre"
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            PremiumSurfaceCard(modifier = Modifier.weight(1f)) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text(stringResource(R.string.dashboard_farms), style = MaterialTheme.typography.labelMedium)
                                    Text("${uiState.farms.size}", style = MaterialTheme.typography.titleLarge, color = GreenPrimary)
                                }
                            }
                            PremiumSurfaceCard(modifier = Modifier.weight(1f)) {
                                Column(modifier = Modifier.padding(12.dp)) {
                                    Text(stringResource(R.string.dashboard_active_crops), style = MaterialTheme.typography.labelMedium)
                                    Text("${uiState.activeCrops}", style = MaterialTheme.typography.titleLarge, color = GreenPrimary)
                                }
                            }
                            if (totalArea > 0.0) {
                                PremiumSurfaceCard(modifier = Modifier.weight(1f)) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text(stringResource(R.string.total_farm_area_label), style = MaterialTheme.typography.labelMedium)
                                        Text(String.format(java.util.Locale.getDefault(), "%.1f %s", totalArea, areaUnit), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                                    }
                                }
                            }
                        }
                    }
                }
                if (uiState.errorMessage != null) {
                    item { ErrorBanner(uiState.errorMessage, onRetry = onRefresh) }
                }
                if (uiState.successMessage != null) {
                    item { SuccessBanner(uiState.successMessage) }
                }

                if (uiState.farms.isNotEmpty()) {
                    item {
                        OutlinedTextField(
                            value = searchQuery,
                            onValueChange = { searchQuery = it },
                            placeholder = { Text(stringResource(R.string.search_farms_hint)) },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        )
                    }
                }

                if (uiState.farms.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Rounded.Agriculture,
                            title = stringResource(R.string.empty_farms_title),
                            subtitle = stringResource(R.string.empty_farms_subtitle),
                            actionLabel = stringResource(R.string.add_farm),
                            onAction = { showAddDialog = true },
                        )
                    }
                } else if (filteredFarms.isEmpty()) {
                    item {
                        Text(stringResource(R.string.no_matching_results), style = MaterialTheme.typography.bodyMedium)
                    }
                } else {
                    items(filteredFarms, key = { it.id }) { farm ->
                        FarmCard(
                            farm = farm,
                            onClick = { onFarmClick(farm) },
                            onEdit = { editingFarm = farm },
                            onDelete = { deletingFarm = farm },
                        )
                    }
                }
                item { Spacer(modifier = Modifier.height(72.dp)) }
            }
        }
    }

    if (showAddDialog || editingFarm != null) {
        AddEditFarmDialog(
            initial = editingFarm,
            isSaving = uiState.isSaving,
            onDismiss = {
                showAddDialog = false
                editingFarm = null
            },
            onSave = { name, village, district, state, approx, area, unit ->
                onSaveFarm(editingFarm?.id, name, village, district, state, approx, area, unit) {
                    showAddDialog = false
                    editingFarm = null
                }
            },
        )
    }

    deletingFarm?.let { target ->
        ConfirmDeleteDialog(
            title = stringResource(R.string.delete_farm),
            message = stringResource(R.string.delete_farm_confirm),
            onConfirm = {
                onDeleteFarm(target.id) { deletingFarm = null }
            },
            onDismiss = { deletingFarm = null },
        )
    }
}

@Composable
private fun FarmCard(
    farm: Farm,
    onClick: () -> Unit,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        border = BorderStroke(1.dp, OutlineSoft),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(44.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(LeafTint),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(Icons.Rounded.Agriculture, contentDescription = null, tint = GreenPrimary)
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(farm.name, style = MaterialTheme.typography.titleMedium)
                    val loc = listOfNotNull(farm.village, farm.district, farm.state).joinToString(", ")
                    if (loc.isNotBlank()) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.LocationOn, contentDescription = null, modifier = Modifier.size(14.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                            Spacer(modifier = Modifier.width(4.dp))
                            Text(loc, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
                IconButton(onClick = onEdit) {
                    Icon(Icons.Rounded.Edit, contentDescription = stringResource(R.string.edit_farm), tint = GreenPrimary)
                }
                IconButton(onClick = onDelete) {
                    Icon(Icons.Rounded.Delete, contentDescription = stringResource(R.string.delete_farm), tint = ErrorRed)
                }
            }
            if (farm.area != null) {
                Spacer(modifier = Modifier.height(8.dp))
                Surface(shape = RoundedCornerShape(8.dp), color = LeafTint) {
                    Text(
                        "${farm.area} ${farm.areaUnit}",
                        style = MaterialTheme.typography.labelMedium,
                        color = GreenPrimary,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                    )
                }
            }
        }
    }
}

@Composable
fun FarmDetailScreen(
    uiState: FarmUiState,
    onBack: () -> Unit,
    onPlotClick: (Plot) -> Unit,
    onSavePlot: (String?, String, String, String, String, String, () -> Unit) -> Unit,
    onDeletePlot: (String, () -> Unit) -> Unit,
) {
    val farm = uiState.selectedFarm
    var showAddPlot by remember { mutableStateOf(false) }
    var editingPlot by remember { mutableStateOf<Plot?>(null) }
    var deletingPlot by remember { mutableStateOf<Plot?>(null) }

    Scaffold(
        containerColor = BackgroundSoft,
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddPlot = true },
                containerColor = GreenPrimary,
                contentColor = Color.White,
            ) {
                Icon(Icons.Rounded.Add, contentDescription = stringResource(R.string.add_plot))
            }
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(key = "farm_detail_header") {
                PremiumTopHeader(
                    title = farm?.name ?: stringResource(R.string.farms_title),
                    subtitle = "${uiState.plots.size} ${stringResource(R.string.plots_title)}",
                    onBack = onBack,
                )
            }
            if (farm != null) {
                item {
                    PremiumSurfaceCard {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            val loc = listOfNotNull(farm.village, farm.district, farm.state).joinToString(", ")
                            if (loc.isNotBlank()) Text(loc, style = MaterialTheme.typography.bodyLarge)
                            if (farm.area != null) Text("${stringResource(R.string.area)}: ${farm.area} ${farm.areaUnit}", style = MaterialTheme.typography.bodyMedium)
                            if (!farm.approximateLocation.isNullOrBlank()) Text(farm.approximateLocation, style = MaterialTheme.typography.bodyMedium)
                            Text("${stringResource(R.string.total_plots_label)}: ${uiState.plots.size}", style = MaterialTheme.typography.labelLarge, color = GreenPrimary)
                        }
                    }
                }
            }
            if (uiState.errorMessage != null) item { ErrorBanner(uiState.errorMessage) }
            if (uiState.successMessage != null) item { SuccessBanner(uiState.successMessage) }

            item { Text(stringResource(R.string.plots_title), style = MaterialTheme.typography.titleLarge) }
            if (uiState.isLoading && uiState.plots.isEmpty()) {
                item { FarmListSkeleton(itemCount = 2) }
            } else if (uiState.plots.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Rounded.GridView,
                        title = stringResource(R.string.plots_title),
                        subtitle = stringResource(R.string.empty_plots),
                        actionLabel = stringResource(R.string.add_plot),
                        onAction = { showAddPlot = true },
                    )
                }
            } else {
                items(uiState.plots, key = { it.id }) { plot ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onPlotClick(plot) },
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(LeafTint),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Rounded.GridView, contentDescription = null, tint = GreenPrimary)
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(plot.name, style = MaterialTheme.typography.titleMedium)
                                val meta = listOfNotNull(
                                    plot.area?.let { "$it ${plot.areaUnit}" },
                                    plot.soilType,
                                    plot.irrigationType,
                                ).joinToString(" • ")
                                if (meta.isNotBlank()) Text(meta, style = MaterialTheme.typography.bodyMedium)
                            }
                            IconButton(onClick = { editingPlot = plot }) {
                                Icon(Icons.Rounded.Edit, contentDescription = stringResource(R.string.edit_plot), tint = GreenPrimary)
                            }
                            IconButton(onClick = { deletingPlot = plot }) {
                                Icon(Icons.Rounded.Delete, contentDescription = stringResource(R.string.delete_plot), tint = ErrorRed)
                            }
                        }
                    }
                }
            }
            item { Spacer(modifier = Modifier.height(72.dp)) }
        }
    }

    if (showAddPlot || editingPlot != null) {
        AddEditPlotDialog(
            initial = editingPlot,
            isSaving = uiState.isSaving,
            onDismiss = {
                showAddPlot = false
                editingPlot = null
            },
            onSave = { name, area, unit, soil, irrigation ->
                onSavePlot(editingPlot?.id, name, area, unit, soil, irrigation) {
                    showAddPlot = false
                    editingPlot = null
                }
            },
        )
    }

    deletingPlot?.let { target ->
        ConfirmDeleteDialog(
            title = stringResource(R.string.delete_plot),
            message = stringResource(R.string.delete_plot_confirm),
            onConfirm = { onDeletePlot(target.id) { deletingPlot = null } },
            onDismiss = { deletingPlot = null },
        )
    }
}

@Composable
fun PlotDetailScreen(
    uiState: FarmUiState,
    onBack: () -> Unit,
    onSaveCrop: (String?, String, String, String, String, String, () -> Unit) -> Unit,
    onDeleteCrop: (String) -> Unit,
) {
    val plot = uiState.selectedPlot
    var showAddCrop by remember { mutableStateOf(false) }
    var editingCrop by remember { mutableStateOf<Crop?>(null) }
    var deletingCrop by remember { mutableStateOf<Crop?>(null) }
    var viewingCrop by remember { mutableStateOf<Crop?>(null) }
    var cropSearch by rememberSaveable { mutableStateOf("") }
    var statusFilter by rememberSaveable { mutableStateOf<String?>(null) }

    val filteredCrops = remember(uiState.crops, cropSearch, statusFilter) {
        val q = cropSearch.trim().lowercase()
        uiState.crops.filter { c ->
            val matchesQuery = q.isEmpty() ||
                c.cropName.lowercase().contains(q) ||
                (c.variety?.lowercase()?.contains(q) == true)
            val matchesStatus = statusFilter == null || c.status.equals(statusFilter, ignoreCase = true)
            matchesQuery && matchesStatus
        }
    }

    Scaffold(
        containerColor = BackgroundSoft,
        floatingActionButton = {
            FloatingActionButton(
                onClick = { showAddCrop = true },
                containerColor = GreenPrimary,
                contentColor = Color.White,
            ) {
                Icon(Icons.Rounded.Add, contentDescription = stringResource(R.string.add_crop))
            }
        },
    ) { padding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            item(key = "plot_detail_header") {
                PremiumTopHeader(
                    title = plot?.name ?: stringResource(R.string.crops_title),
                    subtitle = "${uiState.crops.size} ${stringResource(R.string.crops_title)}",
                    onBack = onBack,
                )
            }
            if (uiState.errorMessage != null) item { ErrorBanner(uiState.errorMessage) }
            if (uiState.successMessage != null) item { SuccessBanner(uiState.successMessage) }

            if (plot != null) {
                item {
                    PremiumSurfaceCard {
                        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            val meta = listOfNotNull(
                                plot.area?.let { "${stringResource(R.string.area)}: $it ${plot.areaUnit}" },
                                plot.soilType?.let { "${stringResource(R.string.soil_type)}: $it" },
                                plot.irrigationType?.let { "${stringResource(R.string.irrigation_type)}: $it" },
                            ).joinToString(" • ")
                            if (meta.isNotBlank()) Text(meta, style = MaterialTheme.typography.bodyMedium)
                            Text("${stringResource(R.string.total_crops_label)}: ${uiState.crops.size}", style = MaterialTheme.typography.labelLarge, color = GreenPrimary)
                        }
                    }
                }
            }
            item { Text(stringResource(R.string.crops_title), style = MaterialTheme.typography.titleLarge) }
            if (uiState.crops.isNotEmpty()) {
                item {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = cropSearch,
                            onValueChange = { cropSearch = it },
                            placeholder = { Text(stringResource(R.string.search_crops_hint)) },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        )
                        Row(
                            modifier = Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            FilterChip(
                                selected = statusFilter == null,
                                onClick = { statusFilter = null },
                                label = { Text(stringResource(R.string.filter_all_status)) },
                            )
                            CROP_STATUSES.forEach { st ->
                                FilterChip(
                                    selected = statusFilter == st,
                                    onClick = { statusFilter = if (statusFilter == st) null else st },
                                    label = { Text(st) },
                                )
                            }
                        }
                    }
                }
            }
            if (uiState.isLoading && uiState.crops.isEmpty()) {
                item { FarmListSkeleton(itemCount = 2) }
            } else if (uiState.crops.isEmpty()) {
                item {
                    EmptyStateCard(
                        icon = Icons.Rounded.Eco,
                        title = stringResource(R.string.crops_title),
                        subtitle = stringResource(R.string.empty_crops),
                        actionLabel = stringResource(R.string.add_crop),
                        onAction = { showAddCrop = true },
                    )
                }
            } else if (filteredCrops.isEmpty()) {
                item {
                    Text(stringResource(R.string.no_matching_results), style = MaterialTheme.typography.bodyMedium)
                }
            } else {
                items(filteredCrops, key = { it.id }) { crop ->
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { viewingCrop = crop },
                        shape = RoundedCornerShape(18.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    ) {
                        Row(
                            modifier = Modifier.padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(LeafTint),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Rounded.Eco, contentDescription = null, tint = GreenPrimary)
                            }
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(crop.cropName, style = MaterialTheme.typography.titleMedium)
                                val meta = listOfNotNull(crop.variety, crop.currentStage, crop.sowingDate).joinToString(" • ")
                                if (meta.isNotBlank()) Text(meta, style = MaterialTheme.typography.bodyMedium)
                                Spacer(modifier = Modifier.height(4.dp))
                                Surface(shape = RoundedCornerShape(6.dp), color = LeafTint) {
                                    Text(
                                        crop.status.uppercase(),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = GreenPrimary,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp),
                                    )
                                }
                            }
                            IconButton(onClick = { editingCrop = crop }) {
                                Icon(Icons.Rounded.Edit, contentDescription = stringResource(R.string.edit_crop), tint = GreenPrimary)
                            }
                            IconButton(onClick = { deletingCrop = crop }) {
                                Icon(Icons.Rounded.Delete, contentDescription = stringResource(R.string.delete_crop), tint = ErrorRed)
                            }
                        }
                    }
                }
            }
            item { Spacer(modifier = Modifier.height(72.dp)) }
        }
    }

    if (showAddCrop || editingCrop != null) {
        AddEditCropDialog(
            initial = editingCrop,
            isSaving = uiState.isSaving,
            onDismiss = {
                showAddCrop = false
                editingCrop = null
            },
            onSave = { name, variety, sowing, stage, status ->
                onSaveCrop(editingCrop?.id, name, variety, sowing, stage, status) {
                    showAddCrop = false
                    editingCrop = null
                }
            },
        )
    }

    deletingCrop?.let { target ->
        ConfirmDeleteDialog(
            title = stringResource(R.string.delete_crop),
            message = stringResource(R.string.delete_crop_confirm),
            onConfirm = {
                onDeleteCrop(target.id)
                deletingCrop = null
            },
            onDismiss = { deletingCrop = null },
        )
    }

    viewingCrop?.let { target ->
        AlertDialog(
            onDismissRequest = { viewingCrop = null },
            title = { Text(stringResource(R.string.crop_details_title)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("${stringResource(R.string.crop_name)}: ${target.cropName}", style = MaterialTheme.typography.bodyLarge)
                    uiState.selectedFarm?.let { f ->
                        Text("${stringResource(R.string.parent_farm_label)}: ${f.name}", style = MaterialTheme.typography.bodyMedium)
                    }
                    plot?.let { p ->
                        Text("${stringResource(R.string.parent_plot_label)}: ${p.name}", style = MaterialTheme.typography.bodyMedium)
                    }
                    target.variety?.let { Text("${stringResource(R.string.variety)}: $it", style = MaterialTheme.typography.bodyMedium) }
                    target.sowingDate?.let { Text("${stringResource(R.string.sowing_date)}: $it", style = MaterialTheme.typography.bodyMedium) }
                    target.currentStage?.let { Text("${stringResource(R.string.crop_stage)}: $it", style = MaterialTheme.typography.bodyMedium) }
                    Text("${stringResource(R.string.crop_status)}: ${target.status}", style = MaterialTheme.typography.bodyMedium)
                }
            },
            confirmButton = {
                Button(onClick = { viewingCrop = null }) {
                    Text(stringResource(R.string.cancel))
                }
            },
        )
    }
}

@Composable
private fun AddEditFarmDialog(
    initial: Farm?,
    isSaving: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String, String, String, String) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf(initial?.name ?: "") }
    var village by rememberSaveable { mutableStateOf(initial?.village ?: "") }
    var district by rememberSaveable { mutableStateOf(initial?.district ?: "") }
    var state by rememberSaveable { mutableStateOf(initial?.state ?: "") }
    var approx by rememberSaveable { mutableStateOf(initial?.approximateLocation ?: "") }
    var area by rememberSaveable { mutableStateOf(initial?.area?.toString() ?: "") }
    var unit by rememberSaveable { mutableStateOf(initial?.areaUnit ?: "acre") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(if (initial == null) R.string.add_farm else R.string.edit_farm)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.farm_name)) }, singleLine = true)
                OutlinedTextField(village, { village = it }, label = { Text(stringResource(R.string.village)) }, singleLine = true)
                OutlinedTextField(district, { district = it }, label = { Text(stringResource(R.string.district)) }, singleLine = true)
                OutlinedTextField(state, { state = it }, label = { Text(stringResource(R.string.state)) }, singleLine = true)
                OutlinedTextField(approx, { approx = it }, label = { Text(stringResource(R.string.approx_location)) }, singleLine = true)
                OutlinedTextField(
                    value = area,
                    onValueChange = { area = Validators.sanitizeDecimalInput(it) },
                    label = { Text(stringResource(R.string.area)) },
                    placeholder = { Text("e.g., 2.5") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    isError = area.isNotBlank() && !Validators.isValidNonNegativeDecimal(area),
                    singleLine = true,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    AREA_UNITS.forEach { u ->
                        FilterChip(selected = unit == u, onClick = { unit = u }, label = { Text(u) })
                    }
                }
            }
        },
        confirmButton = {
            Button(enabled = !isSaving, onClick = { onSave(name, village, district, state, approx, area, unit) }) {
                Text(stringResource(R.string.save))
            }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
private fun AddEditPlotDialog(
    initial: Plot?,
    isSaving: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String, String) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf(initial?.name ?: "") }
    var area by rememberSaveable { mutableStateOf(initial?.area?.toString() ?: "") }
    var unit by rememberSaveable { mutableStateOf(initial?.areaUnit ?: "acre") }
    var soil by rememberSaveable { mutableStateOf(initial?.soilType ?: "") }
    var irrigation by rememberSaveable { mutableStateOf(initial?.irrigationType ?: "") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(if (initial == null) R.string.add_plot else R.string.edit_plot)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.plot_name)) }, singleLine = true)
                OutlinedTextField(
                    value = area,
                    onValueChange = { area = Validators.sanitizeDecimalInput(it) },
                    label = { Text(stringResource(R.string.area)) },
                    placeholder = { Text("e.g., 2.5") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    isError = area.isNotBlank() && !Validators.isValidNonNegativeDecimal(area),
                    singleLine = true,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    AREA_UNITS.forEach { u ->
                        FilterChip(selected = unit == u, onClick = { unit = u }, label = { Text(u) })
                    }
                }
                OutlinedTextField(soil, { soil = it }, label = { Text(stringResource(R.string.soil_type)) }, singleLine = true)
                OutlinedTextField(irrigation, { irrigation = it }, label = { Text(stringResource(R.string.irrigation_type)) }, singleLine = true)
            }
        },
        confirmButton = {
            Button(enabled = !isSaving, onClick = { onSave(name, area, unit, soil, irrigation) }) {
                Text(stringResource(R.string.save))
            }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
private fun AddEditCropDialog(
    initial: Crop?,
    isSaving: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String, String) -> Unit,
) {
    var name by rememberSaveable { mutableStateOf(initial?.cropName ?: "") }
    var variety by rememberSaveable { mutableStateOf(initial?.variety ?: "") }
    var sowing by rememberSaveable { mutableStateOf(initial?.sowingDate ?: "") }
    var stage by rememberSaveable { mutableStateOf(initial?.currentStage ?: "") }
    var status by rememberSaveable { mutableStateOf(initial?.status ?: "active") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(if (initial == null) R.string.add_crop else R.string.edit_crop)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(name, { name = it }, label = { Text(stringResource(R.string.crop_name)) }, singleLine = true)
                OutlinedTextField(variety, { variety = it }, label = { Text(stringResource(R.string.variety)) }, singleLine = true)
                OutlinedTextField(sowing, { sowing = it }, label = { Text(stringResource(R.string.sowing_date)) }, singleLine = true)
                OutlinedTextField(stage, { stage = it }, label = { Text(stringResource(R.string.crop_stage)) }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    CROP_STATUSES.take(3).forEach { s ->
                        FilterChip(selected = status == s, onClick = { status = s }, label = { Text(s) })
                    }
                }
            }
        },
        confirmButton = {
            Button(enabled = !isSaving, onClick = { onSave(name, variety, sowing, stage, status) }) {
                Text(stringResource(R.string.save))
            }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}
