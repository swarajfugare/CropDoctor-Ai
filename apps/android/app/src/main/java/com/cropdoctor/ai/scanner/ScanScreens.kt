package com.cropdoctor.ai.scanner

import android.Manifest
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import coil.compose.AsyncImage
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.EmptyStateCard
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.LoadingStateView
import com.cropdoctor.ai.core.design.StatusPill
import com.cropdoctor.ai.core.design.SuccessBanner
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.WarningAmber
import com.cropdoctor.ai.domain.model.Crop
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.Plot
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.SyncStatus
import java.io.File

@Composable
fun ScanScreen(
    uiState: ScanUiState,
    farms: List<Farm>,
    plots: List<Plot> = emptyList(),
    crops: List<Crop> = emptyList(),
    isOnline: Boolean,
    pendingCount: Int,
    languageCode: String,
    onFarmSelected: (String) -> Unit = {},
    onPlotSelected: (Plot) -> Unit = {},
    onSelectImage: (Uri?) -> Unit,
    onAnalyze: (String, String?, String?, String?, String, Boolean) -> Unit,
    onOpenReport: (ScanReport) -> Unit,
) {
    val context = LocalContext.current
    var selectedFarmId by rememberSaveable { mutableStateOf(farms.firstOrNull()?.id ?: "") }
    if (selectedFarmId.isEmpty() && farms.isNotEmpty()) {
        selectedFarmId = farms.first().id
        onFarmSelected(selectedFarmId)
    }
    var selectedPlotId by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedCropId by rememberSaveable { mutableStateOf<String?>(null) }
    var farmerNotes by rememberSaveable { mutableStateOf("") }
    var showCamera by remember { mutableStateOf(false) }
    var permissionDenied by remember { mutableStateOf(false) }

    val galleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
    ) { uri ->
        if (uri != null) onSelectImage(uri)
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            permissionDenied = false
            showCamera = true
        } else {
            permissionDenied = true
        }
    }

    if (showCamera) {
        CameraCaptureView(
            onCaptured = { uri ->
                showCamera = false
                onSelectImage(uri)
            },
            onCancel = { showCamera = false },
        )
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(stringResource(R.string.scanner_title), style = MaterialTheme.typography.headlineMedium)
            StatusPill(
                isOnline = isOnline,
                syncStatus = if (pendingCount > 0) SyncStatus.PENDING else SyncStatus.SYNCED,
                pendingCount = pendingCount,
            )
        }

        Text(stringResource(R.string.scanner_intro), style = MaterialTheme.typography.bodyMedium)

        if (permissionDenied) {
            ErrorBanner(stringResource(R.string.camera_permission_needed))
        }
        if (uiState.errorMessage != null) {
            ErrorBanner(
                message = uiState.errorMessage,
                onRetry = if (!uiState.isAnalyzing && uiState.selectedImageUri != null && selectedFarmId.isNotBlank()) {
                    { onAnalyze(selectedFarmId, selectedPlotId, selectedCropId, farmerNotes, languageCode, isOnline) }
                } else null,
            )
        }
        if (uiState.infoMessage != null) {
            SuccessBanner(uiState.infoMessage)
        }

        if (farms.isEmpty()) {
            EmptyStateCard(
                icon = Icons.Rounded.CameraAlt,
                title = stringResource(R.string.empty_farms_title),
                subtitle = stringResource(R.string.empty_farms_subtitle),
            )
            return
        }

        // Farm selector chips
        Text(stringResource(R.string.select_farm), style = MaterialTheme.typography.titleMedium)
        Row(
            modifier = Modifier.horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            farms.forEach { farm ->
                FilterChip(
                    selected = selectedFarmId == farm.id,
                    onClick = {
                        selectedFarmId = farm.id
                        selectedPlotId = null
                        selectedCropId = null
                        onFarmSelected(farm.id)
                    },
                    label = { Text(farm.name) },
                )
            }
        }

        if (plots.isNotEmpty()) {
            Text(stringResource(R.string.select_plot_optional), style = MaterialTheme.typography.titleMedium)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                FilterChip(
                    selected = selectedPlotId == null,
                    onClick = {
                        selectedPlotId = null
                        selectedCropId = null
                    },
                    label = { Text(stringResource(R.string.none_selected)) },
                )
                plots.forEach { plot ->
                    FilterChip(
                        selected = selectedPlotId == plot.id,
                        onClick = {
                            selectedPlotId = plot.id
                            selectedCropId = null
                            onPlotSelected(plot)
                        },
                        label = { Text(plot.name) },
                    )
                }
            }
        }

        if (selectedPlotId != null && crops.isNotEmpty()) {
            Text(stringResource(R.string.select_crop_optional), style = MaterialTheme.typography.titleMedium)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                FilterChip(
                    selected = selectedCropId == null,
                    onClick = { selectedCropId = null },
                    label = { Text(stringResource(R.string.none_selected)) },
                )
                crops.forEach { crop ->
                    FilterChip(
                        selected = selectedCropId == crop.id,
                        onClick = { selectedCropId = crop.id },
                        label = { Text(crop.cropName) },
                    )
                }
            }
        }

        // Image preview card
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                if (uiState.selectedImageUri != null) {
                    AsyncImage(
                        model = uiState.selectedImageUri,
                        contentDescription = null,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(220.dp)
                            .clip(RoundedCornerShape(14.dp)),
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(160.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(LeafTint),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Rounded.CameraAlt, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(48.dp))
                    }
                }

                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Button(
                        onClick = {
                            val granted = ContextCompat.checkSelfPermission(
                                context, Manifest.permission.CAMERA,
                            ) == PackageManager.PERMISSION_GRANTED
                            if (granted) showCamera = true
                            else cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(stringResource(R.string.capture_photo))
                    }
                    OutlinedButton(
                        onClick = {
                            galleryLauncher.launch(
                                PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
                            )
                        },
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(stringResource(R.string.choose_gallery))
                    }
                }

                OutlinedTextField(
                    value = farmerNotes,
                    onValueChange = { farmerNotes = it },
                    label = { Text("Notes (optional)") },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(12.dp),
                    maxLines = 3,
                )

                Button(
                    onClick = {
                        onAnalyze(selectedFarmId, selectedPlotId, selectedCropId, farmerNotes, languageCode, isOnline)
                    },
                    enabled = !uiState.isAnalyzing && uiState.selectedImageUri != null && selectedFarmId.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(14.dp),
                ) {
                    if (uiState.isAnalyzing) {
                        CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(stringResource(R.string.analyzing))
                    } else {
                        Text(stringResource(R.string.analyze_image))
                    }
                }
            }
        }

        // Latest result preview
        uiState.latestResult?.let { result ->
            ScanResultCard(report = result, onOpenFull = { onOpenReport(result) })
        }
    }
}

@Composable
private fun CameraCaptureView(
    onCaptured: (Uri) -> Unit,
    onCancel: () -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val imageCapture = remember { ImageCapture.Builder().build() }

    Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                val previewView = PreviewView(ctx)
                val cameraProviderFuture = ProcessCameraProvider.getInstance(ctx)
                cameraProviderFuture.addListener({
                    val provider = cameraProviderFuture.get()
                    val preview = Preview.Builder().build().also {
                        it.surfaceProvider = previewView.surfaceProvider
                    }
                    runCatching {
                        provider.unbindAll()
                        provider.bindToLifecycle(
                            lifecycleOwner,
                            CameraSelector.DEFAULT_BACK_CAMERA,
                            preview,
                            imageCapture,
                        )
                    }
                }, ContextCompat.getMainExecutor(ctx))
                previewView
            },
        )
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .padding(24.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            OutlinedButton(onClick = onCancel, shape = RoundedCornerShape(14.dp)) {
                Text(stringResource(R.string.cancel), color = Color.White)
            }
            Button(
                onClick = {
                    val file = File(context.cacheDir, "scan_${System.currentTimeMillis()}.jpg")
                    val output = ImageCapture.OutputFileOptions.Builder(file).build()
                    imageCapture.takePicture(
                        output,
                        ContextCompat.getMainExecutor(context),
                        object : ImageCapture.OnImageSavedCallback {
                            override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) {
                                onCaptured(Uri.fromFile(file))
                            }
                            override fun onError(exception: ImageCaptureException) {
                                onCancel()
                            }
                        },
                    )
                },
                shape = RoundedCornerShape(50),
                modifier = Modifier.height(56.dp),
            ) {
                Icon(Icons.Rounded.CameraAlt, contentDescription = null)
                Spacer(modifier = Modifier.width(6.dp))
                Text(stringResource(R.string.capture_photo))
            }
        }
    }
}

@Composable
private fun ScanResultCard(report: ScanReport, onOpenFull: () -> Unit) {
    val isUnknown = report.isLowConfidence || report.predictedIssue == "unable_to_identify_reliably"
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onOpenFull),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    if (isUnknown) Icons.Rounded.WarningAmber else Icons.Rounded.CheckCircle,
                    contentDescription = null,
                    tint = if (isUnknown) WarningAmber else GreenPrimary,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Text(
                    if (isUnknown) stringResource(R.string.unable_to_identify)
                    else report.predictedIssue.replace("_", " "),
                    style = MaterialTheme.typography.titleMedium,
                )
            }
            if (report.confidence != null) {
                Text(
                    "${stringResource(R.string.confidence_label)}: ${(report.confidence * 100).toInt()}%",
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            report.quality?.let { q ->
                if (!q.isAcceptable && q.guidance.isNotEmpty()) {
                    q.guidance.forEach { tip ->
                        Text("• $tip", style = MaterialTheme.typography.bodyMedium, color = WarningAmber)
                    }
                }
            }
            Text(report.limitations, style = MaterialTheme.typography.bodyMedium)
            Text(stringResource(R.string.ai_preliminary_note), style = MaterialTheme.typography.labelMedium, color = WarningAmber)
            Text(
                "Model: ${report.modelVersion} • Tap for full report",
                style = MaterialTheme.typography.labelMedium,
                color = GreenPrimary,
            )
        }
    }
}

@Composable
fun ReportsScreen(
    uiState: ScanUiState,
    farms: List<Farm>,
    languageCode: String,
    onRefresh: (String?) -> Unit,
    onScanClick: (ScanReport) -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize().background(BackgroundSoft),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(stringResource(R.string.reports_title), style = MaterialTheme.typography.headlineMedium)
                IconButton(onClick = { onRefresh(uiState.selectedFarmFilter) }) {
                    Icon(Icons.Rounded.Refresh, contentDescription = stringResource(R.string.refresh), tint = GreenPrimary)
                }
            }
        }

        if (farms.isNotEmpty()) {
            item {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(
                        selected = uiState.selectedFarmFilter == null,
                        onClick = { onRefresh(null) },
                        label = { Text(stringResource(R.string.all_farms)) },
                    )
                    farms.forEach { farm ->
                        FilterChip(
                            selected = uiState.selectedFarmFilter == farm.id,
                            onClick = { onRefresh(farm.id) },
                            label = { Text(farm.name) },
                        )
                    }
                }
            }
        }

        if (uiState.errorMessage != null) item { ErrorBanner(uiState.errorMessage) }
        if (uiState.isLoadingHistory && uiState.scans.isEmpty()) {
            item { LoadingStateView(modifier = Modifier.height(180.dp)) }
        } else if (uiState.scans.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Rounded.Assessment,
                    title = stringResource(R.string.reports_title),
                    subtitle = stringResource(R.string.empty_reports),
                )
            }
        } else {
            items(uiState.scans, key = { it.id }) { report ->
                ScanResultCard(report = report, onOpenFull = { onScanClick(report) })
            }
        }
    }
}

@Composable
fun ScanDetailScreen(
    report: ScanReport,
    infoMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onFeedback: (String) -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = null)
            }
            Text(stringResource(R.string.reports_title), style = MaterialTheme.typography.headlineMedium)
        }
        if (errorMessage != null) ErrorBanner(errorMessage)
        if (infoMessage != null) SuccessBanner(infoMessage)

        if (!report.signedImageUrl.isNullOrBlank()) {
            AsyncImage(
                model = report.signedImageUrl,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .clip(RoundedCornerShape(18.dp)),
            )
        }

        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    if (report.isLowConfidence) stringResource(R.string.unable_to_identify)
                    else report.predictedIssue.replace("_", " "),
                    style = MaterialTheme.typography.titleLarge,
                )
                if (report.confidence != null) {
                    Text("${stringResource(R.string.confidence_label)}: ${(report.confidence * 100).toInt()}%")
                }
                Text("Model: ${report.modelVersion} • Status: ${report.reviewStatus}", style = MaterialTheme.typography.labelMedium)
                Text("Date: ${report.createdAt.take(10)}", style = MaterialTheme.typography.labelMedium)
                Spacer(modifier = Modifier.height(4.dp))
                Text(report.limitations, style = MaterialTheme.typography.bodyMedium)
            }
        }

        report.advisory?.let { adv ->
            Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(stringResource(R.string.reviewed_guidance_label), style = MaterialTheme.typography.titleMedium)
                    Text("${stringResource(R.string.symptoms_label)}: ${adv.symptoms}", style = MaterialTheme.typography.bodyMedium)
                    adv.prevention?.let {
                        Text("${stringResource(R.string.prevention_label)}: $it", style = MaterialTheme.typography.bodyMedium)
                    }
                    adv.safetyNote?.let {
                        Text("${stringResource(R.string.safety_note_label)}: $it", style = MaterialTheme.typography.bodyMedium, color = WarningAmber)
                    }
                    adv.sourceUrl?.let {
                        Text("Source: $it", style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
                    }
                }
            }
        }

        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.feedback_title), style = MaterialTheme.typography.titleMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = LeafTint,
                        modifier = Modifier.clickable { onFeedback("helpful") },
                    ) {
                        Text(stringResource(R.string.feedback_helpful), modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), color = GreenPrimary)
                    }
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = LeafTint,
                        modifier = Modifier.clickable { onFeedback("inaccurate") },
                    ) {
                        Text(stringResource(R.string.feedback_inaccurate), modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), color = GreenPrimary)
                    }
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = LeafTint,
                        modifier = Modifier.clickable { onFeedback("unclear") },
                    ) {
                        Text(stringResource(R.string.feedback_unclear), modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp), color = GreenPrimary)
                    }
                }
            }
        }
    }
}
