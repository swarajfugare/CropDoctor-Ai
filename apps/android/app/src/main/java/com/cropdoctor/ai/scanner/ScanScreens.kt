package com.cropdoctor.ai.scanner

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Cameraswitch
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.TipsAndUpdates
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import coil.compose.AsyncImage
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.EmptyStateCard
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.GreenAccent
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.GreenSecondary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.PremiumSurfaceCard
import com.cropdoctor.ai.core.design.PremiumTopHeader
import com.cropdoctor.ai.core.design.ScanReportSkeleton
import com.cropdoctor.ai.core.design.StatusBadgePill
import com.cropdoctor.ai.core.design.StatusPill
import com.cropdoctor.ai.core.design.SuccessBanner
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.TextPrimary
import com.cropdoctor.ai.core.design.TextSecondary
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
    onBack: () -> Unit = {},
    onOpenReport: (ScanReport) -> Unit,
) {
    val context = LocalContext.current
    val reduceMotion = remember(context) {
        runCatching {
            Settings.Global.getFloat(
                context.contentResolver,
                Settings.Global.ANIMATOR_DURATION_SCALE,
                1f,
            ) == 0f
        }.getOrDefault(false)
    }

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
    var cameraUnavailable by remember { mutableStateOf(false) }

    val galleryLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia(),
    ) { uri ->
        if (uri != null) {
            showCamera = false
            onSelectImage(uri)
        }
    }

    val cameraPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) { granted ->
        if (granted) {
            permissionDenied = false
            cameraUnavailable = false
            showCamera = true
        } else {
            permissionDenied = true
        }
    }

    val openCameraOrRequest: () -> Unit = {
        val granted = ContextCompat.checkSelfPermission(
            context, Manifest.permission.CAMERA,
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            permissionDenied = false
            cameraUnavailable = false
            showCamera = true
        } else {
            cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
        }
    }

    val openGallery: () -> Unit = {
        galleryLauncher.launch(
            PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly),
        )
    }

    if (showCamera) {
        CameraCaptureView(
            onCaptured = { uri ->
                showCamera = false
                onSelectImage(uri)
            },
            onOpenGallery = openGallery,
            onCameraUnavailable = {
                showCamera = false
                cameraUnavailable = true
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
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // SECTION A: PREMIUM HEADER
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                modifier = Modifier.weight(1f),
            ) {
                Surface(
                    shape = CircleShape,
                    color = SurfaceWhite,
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    IconButton(onClick = onBack, modifier = Modifier.size(40.dp)) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = stringResource(R.string.cancel),
                            tint = GreenPrimary,
                        )
                    }
                }
                Surface(
                    shape = CircleShape,
                    color = SurfaceWhite,
                    border = BorderStroke(1.dp, OutlineSoft),
                    modifier = Modifier.size(38.dp),
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Image(
                            painter = painterResource(id = R.drawable.cropdoctor_brand_symbol),
                            contentDescription = stringResource(R.string.app_name),
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.size(24.dp),
                        )
                    }
                }
                Column {
                    Text(
                        text = stringResource(R.string.scanner_title),
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Text(
                        text = stringResource(R.string.scanner_subtitle),
                        style = MaterialTheme.typography.labelMedium,
                        color = TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Spacer(modifier = Modifier.width(8.dp))
        }

        // SECTION G: PERMISSION & ERROR STATES
        if (permissionDenied) {
            CameraPermissionDeniedCard(
                onGrantPermission = openCameraOrRequest,
                onOpenSettings = {
                    val intent = Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", context.packageName, null),
                    )
                    context.startActivity(intent)
                },
                onOpenGallery = openGallery,
            )
        }
        if (cameraUnavailable) {
            ErrorBanner(message = stringResource(R.string.scanner_camera_unavailable))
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

        // Farm / Plot / Crop Context Selectors
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(20.dp),
            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            border = BorderStroke(1.dp, OutlineSoft),
        ) {
            Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.select_farm), style = MaterialTheme.typography.titleMedium, color = TextPrimary)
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
                    Text(stringResource(R.string.select_plot_optional), style = MaterialTheme.typography.labelLarge, color = TextSecondary)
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
                    Text(stringResource(R.string.select_crop_optional), style = MaterialTheme.typography.labelLarge, color = TextSecondary)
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
            }
        }

        // SECTIONS B, D, E, F: SCANNER VIEWPORT / IMAGE PREVIEW & LOADING STATE
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(24.dp),
            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            border = BorderStroke(1.dp, OutlineSoft),
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                if (uiState.selectedImageUri != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(250.dp)
                            .clip(RoundedCornerShape(18.dp))
                            .background(Color(0xFF0F2417)),
                    ) {
                        AsyncImage(
                            model = uiState.selectedImageUri,
                            contentDescription = stringResource(R.string.scanner_title),
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                        )
                        if (uiState.isAnalyzing) {
                            AnalysisScanningOverlay(reduceMotion = reduceMotion)
                        }
                    }
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(18.dp))
                            .background(Brush.linearGradient(listOf(LeafTint, Color(0xFFDDF3E4))))
                            .padding(20.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Image(
                                painter = painterResource(id = R.drawable.dashboard_3d_leaf),
                                contentDescription = stringResource(R.string.scanner_ready_title),
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(88.dp)
                                    .clip(RoundedCornerShape(20.dp)),
                            )
                            Text(
                                text = stringResource(R.string.scanner_ready_title),
                                style = MaterialTheme.typography.titleMedium,
                                color = GreenPrimary,
                                fontWeight = FontWeight.Bold,
                            )
                            Text(
                                text = stringResource(R.string.scanner_ready_subtitle),
                                style = MaterialTheme.typography.bodyMedium,
                                color = TextSecondary,
                                textAlign = TextAlign.Center,
                            )
                        }
                    }
                }

                // SECTION D: CAMERA & GALLERY CONTROLS
                BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                    val stackButtons = maxWidth < 340.dp
                    if (stackButtons) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = openCameraOrRequest,
                                enabled = !uiState.isAnalyzing,
                                modifier = Modifier.fillMaxWidth().height(48.dp),
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = GreenPrimary),
                            ) {
                                Icon(Icons.Rounded.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (uiState.selectedImageUri != null) stringResource(R.string.retake_photo)
                                    else stringResource(R.string.capture_photo),
                                )
                            }
                            OutlinedButton(
                                onClick = openGallery,
                                enabled = !uiState.isAnalyzing,
                                modifier = Modifier.fillMaxWidth().height(48.dp),
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, OutlineSoft),
                            ) {
                                Icon(Icons.Rounded.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp), tint = GreenPrimary)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(text = stringResource(R.string.choose_gallery), color = GreenPrimary)
                            }
                        }
                    } else {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = openCameraOrRequest,
                                enabled = !uiState.isAnalyzing,
                                modifier = Modifier.weight(1f).height(48.dp),
                                shape = RoundedCornerShape(14.dp),
                                colors = ButtonDefaults.buttonColors(containerColor = GreenPrimary),
                            ) {
                                Icon(Icons.Rounded.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = if (uiState.selectedImageUri != null) stringResource(R.string.retake_photo)
                                    else stringResource(R.string.capture_photo),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            OutlinedButton(
                                onClick = openGallery,
                                enabled = !uiState.isAnalyzing,
                                modifier = Modifier.weight(1f).height(48.dp),
                                shape = RoundedCornerShape(14.dp),
                                border = BorderStroke(1.dp, OutlineSoft),
                            ) {
                                Icon(Icons.Rounded.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp), tint = GreenPrimary)
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(
                                    text = stringResource(R.string.choose_gallery),
                                    color = GreenPrimary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = farmerNotes,
                    onValueChange = { farmerNotes = it },
                    enabled = !uiState.isAnalyzing,
                    label = { Text(stringResource(R.string.scanner_notes_label)) },
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    maxLines = 3,
                )

                Button(
                    onClick = {
                        onAnalyze(selectedFarmId, selectedPlotId, selectedCropId, farmerNotes, languageCode, isOnline)
                    },
                    enabled = !uiState.isAnalyzing && uiState.selectedImageUri != null && selectedFarmId.isNotBlank(),
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(16.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = GreenSecondary),
                ) {
                    if (uiState.isAnalyzing) {
                        CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(stringResource(R.string.analyzing), fontWeight = FontWeight.Bold)
                    } else {
                        Icon(Icons.Rounded.Eco, contentDescription = null, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(stringResource(R.string.analyze_image), fontWeight = FontWeight.Bold)
                    }
                }

                AnimatedVisibility(visible = uiState.isAnalyzing, enter = fadeIn()) {
                    Text(
                        text = stringResource(R.string.scanner_analyzing_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
        }

        // SECTION C: SCANNING GUIDE CARD
        ScanningGuideCard()

        // Latest result preview
        uiState.latestResult?.let { result ->
            ScanResultCard(report = result, onOpenFull = { onOpenReport(result) })
        }
    }
}

@Composable
private fun ScanningGuideCard() {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        border = BorderStroke(1.dp, OutlineSoft),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.TipsAndUpdates, contentDescription = null, tint = GreenSecondary, modifier = Modifier.size(20.dp))
                Text(
                    text = stringResource(R.string.scanner_guide_title),
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                )
            }
            listOf(
                stringResource(R.string.scanner_tip_frame),
                stringResource(R.string.scanner_tip_light),
                stringResource(R.string.scanner_tip_focus),
            ).forEach { tip ->
                Row(
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(
                        imageVector = Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = GreenSecondary,
                        modifier = Modifier.size(16.dp).padding(top = 2.dp),
                    )
                    Text(text = tip, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                }
            }
        }
    }
}

@Composable
private fun CameraPermissionDeniedCard(
    onGrantPermission: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenGallery: () -> Unit,
) {
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.45f)),
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.WarningAmber, contentDescription = null, tint = WarningAmber)
                Text(
                    text = stringResource(R.string.scanner_permission_denied_title),
                    style = MaterialTheme.typography.titleMedium,
                    color = TextPrimary,
                )
            }
            Text(
                text = stringResource(R.string.camera_permission_needed),
                style = MaterialTheme.typography.bodyMedium,
                color = TextSecondary,
            )
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(
                    onClick = onGrantPermission,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Text(stringResource(R.string.scanner_grant_camera), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                OutlinedButton(
                    onClick = onOpenSettings,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Icons.Rounded.Settings, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(stringResource(R.string.scanner_permission_open_settings), maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            OutlinedButton(
                onClick = onOpenGallery,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
            ) {
                Icon(Icons.Rounded.PhotoLibrary, contentDescription = null, modifier = Modifier.size(16.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(stringResource(R.string.choose_gallery))
            }
        }
    }
}

@Composable
private fun AnalysisScanningOverlay(reduceMotion: Boolean) {
    val pulseAlpha by if (!reduceMotion) {
        val transition = rememberInfiniteTransition(label = "scan_pulse")
        transition.animateFloat(
            initialValue = 0.25f,
            targetValue = 0.65f,
            animationSpec = infiniteRepeatable(
                animation = tween(900),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "scan_alpha",
        )
    } else {
        remember { mutableStateOf(0.45f) }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0A2E17).copy(alpha = pulseAlpha)),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp)) {
            CircularProgressIndicator(color = GreenAccent, strokeWidth = 3.dp, modifier = Modifier.size(36.dp))
            Text(
                text = stringResource(R.string.analyzing),
                style = MaterialTheme.typography.titleMedium,
                color = Color.White,
            )
        }
    }
}

@Composable
private fun CameraCaptureView(
    onCaptured: (Uri) -> Unit,
    onOpenGallery: () -> Unit,
    onCameraUnavailable: () -> Unit,
    onCancel: () -> Unit,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val imageCapture = remember { ImageCapture.Builder().build() }
    var lensFacing by remember { mutableIntStateOf(CameraSelector.LENS_FACING_BACK) }
    var previewViewRef by remember { mutableStateOf<PreviewView?>(null) }

    LaunchedEffect(lensFacing, previewViewRef) {
        val previewView = previewViewRef ?: return@LaunchedEffect
        val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
        cameraProviderFuture.addListener({
            val provider = runCatching { cameraProviderFuture.get() }.getOrNull()
            if (provider == null) {
                onCameraUnavailable()
                return@addListener
            }
            val selector = CameraSelector.Builder().requireLensFacing(lensFacing).build()
            val preview = Preview.Builder().build().also {
                it.surfaceProvider = previewView.surfaceProvider
            }
            val bound = runCatching {
                provider.unbindAll()
                provider.bindToLifecycle(lifecycleOwner, selector, preview, imageCapture)
            }
            if (bound.isFailure) {
                onCameraUnavailable()
            }
        }, ContextCompat.getMainExecutor(context))
    }

    Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                PreviewView(ctx).also { previewViewRef = it }
            },
        )

        // Top controls: Back + Switch Camera
        Row(
            modifier = Modifier
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 16.dp, vertical = 12.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(shape = CircleShape, color = Color.Black.copy(alpha = 0.5f)) {
                IconButton(onClick = onCancel) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = stringResource(R.string.cancel), tint = Color.White)
                }
            }
            Surface(shape = RoundedCornerShape(999.dp), color = Color.Black.copy(alpha = 0.5f)) {
                Text(
                    text = stringResource(R.string.scanner_tip_frame),
                    style = MaterialTheme.typography.labelMedium,
                    color = Color.White,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                )
            }
            Surface(shape = CircleShape, color = Color.Black.copy(alpha = 0.5f)) {
                IconButton(
                    onClick = {
                        lensFacing = if (lensFacing == CameraSelector.LENS_FACING_BACK) {
                            CameraSelector.LENS_FACING_FRONT
                        } else {
                            CameraSelector.LENS_FACING_BACK
                        }
                    },
                ) {
                    Icon(Icons.Rounded.Cameraswitch, contentDescription = stringResource(R.string.scanner_switch_camera), tint = Color.White)
                }
            }
        }

        // Centered Leaf Scanning Frame Overlay with 4 corner brackets
        Box(
            modifier = Modifier
                .align(Alignment.Center)
                .size(260.dp),
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val stroke = 4.dp.toPx()
                val cornerLen = 34.dp.toPx()
                val w = size.width
                val h = size.height
                val c = GreenAccent
                // Top-left
                drawLine(c, Offset(0f, 0f), Offset(cornerLen, 0f), stroke, StrokeCap.Round)
                drawLine(c, Offset(0f, 0f), Offset(0f, cornerLen), stroke, StrokeCap.Round)
                // Top-right
                drawLine(c, Offset(w - cornerLen, 0f), Offset(w, 0f), stroke, StrokeCap.Round)
                drawLine(c, Offset(w, 0f), Offset(w, cornerLen), stroke, StrokeCap.Round)
                // Bottom-left
                drawLine(c, Offset(0f, h - cornerLen), Offset(0f, h), stroke, StrokeCap.Round)
                drawLine(c, Offset(0f, h), Offset(cornerLen, h), stroke, StrokeCap.Round)
                // Bottom-right
                drawLine(c, Offset(w - cornerLen, h), Offset(w, h), stroke, StrokeCap.Round)
                drawLine(c, Offset(w, h - cornerLen), Offset(w, h), stroke, StrokeCap.Round)
            }
        }

        // Bottom controls: Gallery + Capture + Cancel
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 24.dp, vertical = 24.dp),
            horizontalArrangement = Arrangement.SpaceEvenly,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(shape = CircleShape, color = Color.Black.copy(alpha = 0.5f)) {
                IconButton(onClick = onOpenGallery) {
                    Icon(Icons.Rounded.PhotoLibrary, contentDescription = stringResource(R.string.choose_gallery), tint = Color.White)
                }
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
                                onCameraUnavailable()
                            }
                        },
                    )
                },
                shape = CircleShape,
                colors = ButtonDefaults.buttonColors(containerColor = GreenSecondary),
                modifier = Modifier.size(72.dp),
            ) {
                Icon(Icons.Rounded.CameraAlt, contentDescription = stringResource(R.string.capture_photo), tint = Color.White, modifier = Modifier.size(30.dp))
            }
            OutlinedButton(
                onClick = onCancel,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.6f)),
            ) {
                Text(stringResource(R.string.cancel), color = Color.White)
            }
        }
    }
}

@Composable
private fun ScanResultCard(report: ScanReport, onOpenFull: () -> Unit) {
    val isUnknown = report.isLowConfidence || report.predictedIssue == "unable_to_identify_reliably"
    val isConfirmed = report.reviewStatus.equals("approved", ignoreCase = true) ||
        report.reviewStatus.equals("confirmed", ignoreCase = true)
    val badgeText = when {
        isConfirmed -> stringResource(R.string.scan_status_confirmed)
        isUnknown -> stringResource(R.string.scan_status_needs_review)
        else -> stringResource(R.string.scan_status_ai_prediction)
    }
    val badgeFg = when {
        isConfirmed -> GreenPrimary
        isUnknown -> WarningAmber
        else -> GreenSecondary
    }
    val badgeBg = when {
        isConfirmed -> LeafTint
        isUnknown -> WarningAmber.copy(alpha = 0.14f)
        else -> GreenSecondary.copy(alpha = 0.12f)
    }

    PremiumSurfaceCard(onClick = onOpenFull) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Icon(
                        if (isUnknown) Icons.Rounded.WarningAmber else Icons.Rounded.CheckCircle,
                        contentDescription = null,
                        tint = badgeFg,
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        if (isUnknown) stringResource(R.string.unable_to_identify)
                        else report.predictedIssue.replace("_", " "),
                        style = MaterialTheme.typography.titleMedium,
                        color = TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Spacer(modifier = Modifier.width(8.dp))
                StatusBadgePill(text = badgeText, fgColor = badgeFg, bgColor = badgeBg)
            }
            Text(
                text = listOfNotNull(report.cropName, report.createdAt.take(10)).joinToString(" • "),
                style = MaterialTheme.typography.labelMedium,
                color = TextSecondary,
            )
            if (report.confidence != null) {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text(stringResource(R.string.confidence_label), style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                        Text("${(report.confidence * 100).toInt()}%", style = MaterialTheme.typography.labelLarge, color = badgeFg)
                    }
                    LinearProgressIndicator(
                        progress = { report.confidence.toFloat().coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(999.dp)),
                        color = badgeFg,
                        trackColor = OutlineSoft,
                    )
                }
            }
            report.quality?.let { q ->
                if (!q.isAcceptable && q.guidance.isNotEmpty()) {
                    q.guidance.forEach { tip ->
                        Text("• $tip", style = MaterialTheme.typography.bodyMedium, color = WarningAmber)
                    }
                }
            }
            Text(report.limitations, style = MaterialTheme.typography.bodyMedium, color = TextSecondary, maxLines = 2, overflow = TextOverflow.Ellipsis)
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
    var searchQuery by rememberSaveable { mutableStateOf("") }
    var statusFilter by rememberSaveable { mutableStateOf("all") }

    val filteredScans = remember(uiState.scans, searchQuery, statusFilter) {
        uiState.scans.filter { s ->
            val matchesQuery = searchQuery.isBlank() ||
                s.predictedIssue.contains(searchQuery, ignoreCase = true) ||
                (s.cropName?.contains(searchQuery, ignoreCase = true) == true) ||
                (s.farmerNotes?.contains(searchQuery, ignoreCase = true) == true)
            val matchesStatus = when (statusFilter) {
                "needs_review" -> s.isLowConfidence || s.reviewStatus.equals("needs_review", ignoreCase = true)
                "screened" -> !s.isLowConfidence && !s.reviewStatus.equals("needs_review", ignoreCase = true)
                else -> true
            }
            matchesQuery && matchesStatus
        }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(BackgroundSoft),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(key = "reports_header") {
            PremiumTopHeader(
                title = stringResource(R.string.reports_title),
                subtitle = "${uiState.scans.size} ${stringResource(R.string.dashboard_scans)}",
                trailing = {
                    Surface(
                        shape = CircleShape,
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, OutlineSoft),
                    ) {
                        IconButton(onClick = { onRefresh(uiState.selectedFarmFilter) }, modifier = Modifier.size(40.dp)) {
                            Icon(Icons.Rounded.Refresh, contentDescription = stringResource(R.string.refresh), tint = GreenPrimary)
                        }
                    }
                },
            )
        }

        item(key = "reports_search") {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = GreenPrimary) },
                placeholder = { Text(stringResource(R.string.reports_search_hint)) },
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            )
        }

        item(key = "reports_filters") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    FilterChip(selected = statusFilter == "all", onClick = { statusFilter = "all" }, label = { Text(stringResource(R.string.filter_all_status)) })
                    FilterChip(selected = statusFilter == "needs_review", onClick = { statusFilter = "needs_review" }, label = { Text(stringResource(R.string.filter_needs_review)) })
                    FilterChip(selected = statusFilter == "screened", onClick = { statusFilter = "screened" }, label = { Text(stringResource(R.string.filter_screened)) })
                }
                if (farms.isNotEmpty()) {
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
        }

        if (uiState.errorMessage != null) item(key = "reports_err") { ErrorBanner(uiState.errorMessage) }
        if (uiState.isLoadingHistory && uiState.scans.isEmpty()) {
            item(key = "reports_skel") { ScanReportSkeleton(itemCount = 3) }
        } else if (filteredScans.isEmpty()) {
            item(key = "reports_empty") {
                EmptyStateCard(
                    icon = Icons.Rounded.Assessment,
                    title = stringResource(R.string.reports_title),
                    subtitle = stringResource(R.string.empty_reports),
                )
            }
        } else {
            items(filteredScans, key = { it.id }) { report ->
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
    val context = LocalContext.current
    val isUnknown = report.isLowConfidence || report.predictedIssue == "unable_to_identify_reliably"
    val isConfirmed = report.reviewStatus.equals("approved", ignoreCase = true) ||
        report.reviewStatus.equals("confirmed", ignoreCase = true)
    val badgeText = when {
        isConfirmed -> stringResource(R.string.scan_status_confirmed)
        isUnknown -> stringResource(R.string.scan_status_needs_review)
        else -> stringResource(R.string.scan_status_ai_prediction)
    }
    val badgeFg = when {
        isConfirmed -> GreenPrimary
        isUnknown -> WarningAmber
        else -> GreenSecondary
    }
    val badgeBg = when {
        isConfirmed -> LeafTint
        isUnknown -> WarningAmber.copy(alpha = 0.14f)
        else -> GreenSecondary.copy(alpha = 0.12f)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        PremiumTopHeader(
            title = stringResource(R.string.scan_detail_title),
            subtitle = listOfNotNull(report.cropName, report.createdAt.take(10)).joinToString(" • "),
            onBack = onBack,
            trailing = {
                Surface(
                    shape = CircleShape,
                    color = SurfaceWhite,
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    IconButton(
                        onClick = {
                            val summary = buildString {
                                append("CropDoctor AI — ")
                                append(if (isUnknown) "Needs Review" else report.predictedIssue.replace("_", " "))
                                report.cropName?.let { append(" ($it)") }
                                report.confidence?.let { append(" | Confidence: ${(it * 100).toInt()}%") }
                                append(" | Date: ${report.createdAt.take(10)}")
                                append("\nNote: ${report.limitations}")
                            }
                            val shareIntent = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, summary)
                            }
                            context.startActivity(Intent.createChooser(shareIntent, null))
                        },
                        modifier = Modifier.size(40.dp),
                    ) {
                        Icon(Icons.Rounded.Share, contentDescription = stringResource(R.string.share_report), tint = GreenPrimary)
                    }
                }
            },
        )

        if (errorMessage != null) ErrorBanner(errorMessage)
        if (infoMessage != null) SuccessBanner(infoMessage)

        if (!report.signedImageUrl.isNullOrBlank()) {
            AsyncImage(
                model = report.signedImageUrl,
                contentDescription = report.cropName ?: stringResource(R.string.scan_detail_title),
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(230.dp)
                    .clip(RoundedCornerShape(20.dp)),
            )
        }

        PremiumSurfaceCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = if (isUnknown) stringResource(R.string.unable_to_identify)
                        else report.predictedIssue.replace("_", " "),
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    StatusBadgePill(text = badgeText, fgColor = badgeFg, bgColor = badgeBg)
                }

                if (report.confidence != null) {
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text(stringResource(R.string.confidence_label), style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                            Text("${(report.confidence * 100).toInt()}%", style = MaterialTheme.typography.labelLarge, color = badgeFg)
                        }
                        LinearProgressIndicator(
                            progress = { report.confidence.toFloat().coerceIn(0f, 1f) },
                            modifier = Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(999.dp)),
                            color = badgeFg,
                            trackColor = OutlineSoft,
                        )
                    }
                }

                Text(
                    text = listOfNotNull(report.cropName, report.createdAt.take(10)).joinToString(" • "),
                    style = MaterialTheme.typography.labelMedium,
                    color = TextSecondary,
                )
                Text(report.limitations, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                Text(stringResource(R.string.ai_preliminary_note), style = MaterialTheme.typography.labelMedium, color = WarningAmber)
            }
        }

        report.advisory?.let { adv ->
            PremiumSurfaceCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(R.string.reviewed_guidance_label), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                    Text("${stringResource(R.string.symptoms_label)}: ${adv.symptoms}", style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                    adv.prevention?.let {
                        Text("${stringResource(R.string.prevention_label)}: $it", style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                    }
                    adv.safetyNote?.let {
                        Text("${stringResource(R.string.safety_note_label)}: $it", style = MaterialTheme.typography.bodyMedium, color = WarningAmber)
                    }
                    adv.sourceUrl?.let {
                        Text("Source: $it", style = MaterialTheme.typography.labelMedium, color = GreenSecondary)
                    }
                }
            }
        }

        PremiumSurfaceCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(stringResource(R.string.feedback_title), style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(
                        "helpful" to R.string.feedback_helpful,
                        "inaccurate" to R.string.feedback_inaccurate,
                        "unclear" to R.string.feedback_unclear,
                    ).forEach { (fbKey, labelRes) ->
                        Surface(
                            shape = RoundedCornerShape(12.dp),
                            color = LeafTint,
                            border = BorderStroke(1.dp, OutlineSoft),
                            modifier = Modifier.clickable { onFeedback(fbKey) },
                        ) {
                            Text(
                                text = stringResource(labelRes),
                                style = MaterialTheme.typography.labelLarge,
                                color = GreenPrimary,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}
