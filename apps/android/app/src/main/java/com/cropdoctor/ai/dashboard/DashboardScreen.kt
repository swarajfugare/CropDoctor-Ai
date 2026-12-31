package com.cropdoctor.ai.dashboard

import android.provider.Settings
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateIntAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.NotificationsNone
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.TipsAndUpdates
import androidx.compose.material.icons.rounded.WaterDrop
import androidx.compose.material.icons.rounded.Air
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.DashboardSkeleton
import com.cropdoctor.ai.core.design.EmptyStateCard
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.ErrorRed
import com.cropdoctor.ai.core.design.GreenAccent
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.GreenSecondary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.TextPrimary
import com.cropdoctor.ai.core.design.TextSecondary
import com.cropdoctor.ai.core.design.WarningAmber
import com.cropdoctor.ai.core.network.BackendConnectionState
import com.cropdoctor.ai.core.network.BackendHealthStatus
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.WeatherSnapshot
import com.cropdoctor.ai.farm.FarmUiState
import com.cropdoctor.ai.reports.Phase5UiState
import com.cropdoctor.ai.scanner.ScanUiState
import java.util.Calendar
import java.util.Locale

data class DashboardOverviewMetrics(
    val totalFarms: Int,
    val activeCrops: Int,
    val totalScans: Int,
    val totalAreaDisplay: String?,
    val healthyScans: Int,
    val affectedScans: Int,
    val hasFarmData: Boolean,
)

object DashboardDataMapper {
    fun buildMetrics(
        farmUiState: FarmUiState,
        scanState: ScanUiState,
        phase5State: Phase5UiState,
    ): DashboardOverviewMetrics {
        val intel = phase5State.intelligence
        val totalArea = intel?.totalFarmArea ?: farmUiState.farms.mapNotNull { it.area }.sum()
        val unit = intel?.areaUnitSummary?.takeIf { it.isNotBlank() }
            ?: farmUiState.farms.firstOrNull()?.areaUnit
            ?: "acre"
        val areaText = if (totalArea > 0.0) {
            String.format(Locale.getDefault(), "%.1f %s", totalArea, unit)
        } else {
            null
        }
        val healthyCount = scanState.scans.count { it.predictedIssue.contains("healthy", ignoreCase = true) }
        val affectedCount = scanState.scans.size - healthyCount
        return DashboardOverviewMetrics(
            totalFarms = farmUiState.farms.size,
            activeCrops = intel?.activeCropsCount ?: farmUiState.activeCrops,
            totalScans = phase5State.overview?.totalScans ?: scanState.scans.size,
            totalAreaDisplay = areaText,
            healthyScans = healthyCount,
            affectedScans = affectedCount,
            hasFarmData = farmUiState.farms.isNotEmpty(),
        )
    }

    fun isLowConfidenceScan(report: ScanReport): Boolean {
        val conf = report.confidence ?: return true
        return conf < 0.70 || report.reviewStatus.equals("needs_review", ignoreCase = true)
    }
}

@Composable
fun DashboardScreen(
    farmerName: String?,
    farmUiState: FarmUiState,
    scanState: ScanUiState,
    phase5State: Phase5UiState,
    isOnline: Boolean,
    healthStatus: BackendHealthStatus,
    onRetryHealth: () -> Unit,
    onAddFarm: () -> Unit,
    onOpenMyFarm: () -> Unit,
    onOpenScan: () -> Unit,
    onOpenReports: () -> Unit,
    onOpenProfile: () -> Unit = {},
    onOpenFarmDetail: (Farm) -> Unit,
    onOpenScanDetail: (ScanReport) -> Unit,
) {
    if (farmUiState.isLoading && farmUiState.farms.isEmpty() &&
        scanState.isLoadingHistory && scanState.scans.isEmpty() &&
        phase5State.isLoading && phase5State.overview == null
    ) {
        DashboardSkeleton()
        return
    }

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

    var contentVisible by remember { mutableStateOf(reduceMotion) }
    LaunchedEffect(Unit) { contentVisible = true }

    val hour = remember { Calendar.getInstance().get(Calendar.HOUR_OF_DAY) }
    val greeting = when {
        hour < 12 -> stringResource(R.string.greeting_morning)
        hour < 17 -> stringResource(R.string.greeting_afternoon)
        else -> stringResource(R.string.greeting_evening)
    }
    val displayName = farmerName?.takeIf { it.isNotBlank() } ?: stringResource(R.string.farmer_default_name)
    val metrics = remember(farmUiState, scanState, phase5State) {
        DashboardDataMapper.buildMetrics(farmUiState, scanState, phase5State)
    }
    val pendingFollowUps = remember(phase5State.followUps) {
        phase5State.followUps.filter { !it.observedStatus.equals("resolved", ignoreCase = true) }
    }
    var expandedAdvisoryId by remember { mutableStateOf<String?>(null) }
    var expandedAnnouncementId by remember { mutableStateOf<String?>(null) }

    val errorBannerText = farmUiState.errorMessage ?: phase5State.errorMessage ?: scanState.errorMessage

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // SECTION A: PREMIUM HEADER
        item(key = "header") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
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
                                modifier = Modifier.size(26.dp),
                            )
                        }
                    }
                    Column {
                        Text(
                            text = stringResource(R.string.app_name),
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary,
                            fontWeight = FontWeight.Bold,
                        )
                        if (!isOnline) {
                            Text(
                                text = stringResource(R.string.error_no_internet_retry),
                                style = MaterialTheme.typography.labelMedium,
                                color = WarningAmber,
                            )
                        }
                    }
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Surface(
                        shape = CircleShape,
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, OutlineSoft),
                    ) {
                        IconButton(onClick = onOpenReports, modifier = Modifier.size(40.dp)) {
                            Icon(
                                imageVector = Icons.Rounded.NotificationsNone,
                                contentDescription = stringResource(R.string.dashboard_follow_ups),
                                tint = GreenPrimary,
                            )
                        }
                    }
                    Surface(
                        shape = CircleShape,
                        color = LeafTint,
                        border = BorderStroke(1.dp, OutlineSoft),
                    ) {
                        IconButton(onClick = onOpenProfile, modifier = Modifier.size(40.dp)) {
                            Icon(
                                imageVector = Icons.Rounded.Person,
                                contentDescription = stringResource(R.string.nav_profile),
                                tint = GreenPrimary,
                            )
                        }
                    }
                }
            }
        }

        // SECTION B: PERSONALIZED GREETING
        item(key = "greeting") {
            AnimatedVisibility(
                visible = contentVisible,
                enter = fadeIn(tween(250)) + slideInVertically(tween(250)) { it / 6 },
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        text = "$greeting, $displayName",
                        style = MaterialTheme.typography.headlineMedium,
                        color = TextPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = stringResource(R.string.dashboard_greeting_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = TextSecondary,
                    )
                }
            }
        }

        if (errorBannerText != null) {
            item(key = "error_banner") {
                ErrorBanner(message = errorBannerText, onRetry = onRetryHealth)
            }
        }

        // SECTION C: WEATHER INTELLIGENCE HERO CARD
        item(key = "weather_hero") {
            WeatherHeroCard(
                weather = phase5State.intelligence?.weather,
                reduceMotion = reduceMotion,
            )
        }

        // SECTION D: MY FARM OVERVIEW
        item(key = "farm_overview") {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = stringResource(R.string.dashboard_farm_overview),
                    style = MaterialTheme.typography.titleLarge,
                    color = TextPrimary,
                )
                if (!metrics.hasFarmData && !farmUiState.isLoading) {
                    EmptyStateCard(
                        icon = Icons.Rounded.Agriculture,
                        title = stringResource(R.string.empty_farms_title),
                        subtitle = stringResource(R.string.empty_farms_subtitle),
                        actionLabel = stringResource(R.string.add_farm),
                        onAction = onAddFarm,
                    )
                } else {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        AnimatedMetricCard(
                            icon = Icons.Rounded.Agriculture,
                            count = metrics.totalFarms,
                            label = stringResource(R.string.dashboard_farms),
                            subtitle = metrics.totalAreaDisplay,
                            reduceMotion = reduceMotion,
                            modifier = Modifier.weight(1f),
                        )
                        AnimatedMetricCard(
                            icon = Icons.Rounded.Eco,
                            count = metrics.activeCrops,
                            label = stringResource(R.string.dashboard_active_crops),
                            subtitle = "${metrics.totalScans} ${stringResource(R.string.dashboard_scans)}",
                            reduceMotion = reduceMotion,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        }

        // SECTION E: AI CROP DOCTOR FEATURE CARD
        item(key = "ai_scanner_cta") {
            AiScannerHeroCard(onOpenScan = onOpenScan)
        }

        // SECTION F: QUICK ACTIONS
        item(key = "quick_actions") {
            @OptIn(ExperimentalLayoutApi::class)
            BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
                val cols = if (maxWidth < 340.dp) 2 else 3
                val actions = listOf(
                    Triple(Icons.Rounded.Add, stringResource(R.string.add_farm), onAddFarm),
                    Triple(Icons.Rounded.Eco, stringResource(R.string.dashboard_add_crop), onOpenMyFarm),
                    Triple(Icons.Rounded.Book, stringResource(R.string.quick_diary), onOpenReports),
                    Triple(Icons.Rounded.CalendarMonth, stringResource(R.string.dashboard_calendar), onOpenReports),
                    Triple(Icons.Rounded.Assessment, stringResource(R.string.quick_reports), onOpenReports),
                    Triple(Icons.Rounded.CurrencyRupee, stringResource(R.string.quick_expenses), onOpenReports),
                )
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = stringResource(R.string.quick_actions),
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary,
                    )
                    actions.chunked(cols).forEach { rowItems ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            rowItems.forEach { (icon, label, action) ->
                                QuickActionTile(icon, label, action, Modifier.weight(1f))
                            }
                            repeat(cols - rowItems.size) {
                                Spacer(modifier = Modifier.weight(1f))
                            }
                        }
                    }
                }
            }
        }

        // SECTION G: CROP HEALTH OVERVIEW
        if (scanState.scans.isNotEmpty()) {
            item(key = "crop_health_overview") {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(
                            text = stringResource(R.string.dashboard_crop_health_title),
                            style = MaterialTheme.typography.titleMedium,
                            color = TextPrimary,
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                                Surface(
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(14.dp),
                                    color = LeafTint,
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text(stringResource(R.string.healthy_scans_label), style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                                        Text("${metrics.healthyScans}", style = MaterialTheme.typography.titleLarge, color = GreenPrimary, fontWeight = FontWeight.Bold)
                                    }
                                }
                                Surface(
                                    modifier = Modifier.weight(1f),
                                    shape = RoundedCornerShape(14.dp),
                                    color = WarningAmber.copy(alpha = 0.10f),
                                ) {
                                    Column(modifier = Modifier.padding(12.dp)) {
                                        Text(stringResource(R.string.affected_scans_label), style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                                        Text("${metrics.affectedScans}", style = MaterialTheme.typography.titleLarge, color = WarningAmber, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                    }
                }
            }
        }

        // SECTION G2: PLATFORM ANNOUNCEMENTS
        if (phase5State.announcements.isNotEmpty()) {
            item(key = "announcements_header") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = stringResource(R.string.dashboard_announcements),
                        style = MaterialTheme.typography.titleLarge,
                    )
                }
            }
            items(phase5State.announcements.take(3), key = { "ann_${it.id}" }) { ann ->
                val expanded = expandedAnnouncementId == ann.id
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .animateContentSize()
                        .clickable { expandedAnnouncementId = if (expanded) null else ann.id },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    border = BorderStroke(
                        width = if (ann.priority == "urgent" || ann.priority == "high") 1.5.dp else 1.dp,
                        color = if (ann.priority == "urgent") ErrorRed.copy(alpha = 0.45f)
                        else if (ann.priority == "high") WarningAmber.copy(alpha = 0.55f)
                        else OutlineSoft,
                    ),
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(
                                modifier = Modifier.weight(1f),
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.NotificationsNone,
                                    contentDescription = null,
                                    tint = if (ann.priority == "urgent") ErrorRed else GreenPrimary,
                                    modifier = Modifier.size(18.dp),
                                )
                                Text(
                                    text = ann.title,
                                    style = MaterialTheme.typography.titleSmall,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = if (expanded) 3 else 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            Icon(
                                imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = null,
                                tint = TextSecondary,
                            )
                        }
                        Text(
                            text = if (expanded) ann.fullDescription else ann.shortDescription,
                            style = MaterialTheme.typography.bodySmall,
                            color = TextSecondary,
                            maxLines = if (expanded) 12 else 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        // SECTION H: SMART ADVISORY PREVIEW
        if (phase5State.advisories.isNotEmpty()) {
            item(key = "advisories_header") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(stringResource(R.string.dashboard_advisories), style = MaterialTheme.typography.titleLarge)
                    Text(
                        text = stringResource(R.string.dashboard_view_details),
                        style = MaterialTheme.typography.labelLarge,
                        color = GreenSecondary,
                        modifier = Modifier.clickable { onOpenReports() },
                    )
                }
            }
            items(phase5State.advisories.take(2), key = { "adv_${it.id}" }) { adv ->
                val expanded = expandedAdvisoryId == adv.id
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .animateContentSize()
                        .clickable { expandedAdvisoryId = if (expanded) null else adv.id },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Rounded.TipsAndUpdates, contentDescription = null, tint = GreenSecondary, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(adv.title, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Icon(
                                imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                                contentDescription = null,
                                tint = TextSecondary,
                            )
                        }
                        Text(adv.cropName, style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
                        if (expanded) {
                            Text(adv.content, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                        }
                    }
                }
            }
        }

        // SECTION I: RECENT SCAN REPORTS
        item(key = "recent_scans") {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                border = BorderStroke(1.dp, OutlineSoft),
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(stringResource(R.string.recent_scans), style = MaterialTheme.typography.titleMedium)
                        if (scanState.scans.isNotEmpty()) {
                            Text(
                                text = stringResource(R.string.dashboard_view_details),
                                style = MaterialTheme.typography.labelLarge,
                                color = GreenSecondary,
                                modifier = Modifier.clickable { onOpenReports() },
                            )
                        }
                    }
                    if (scanState.scans.isEmpty()) {
                        Text(stringResource(R.string.no_scans_yet), style = MaterialTheme.typography.bodyMedium)
                    } else {
                        scanState.scans.take(3).forEach { scan ->
                            val lowConf = DashboardDataMapper.isLowConfidenceScan(scan)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .clickable { onOpenScanDetail(scan) }
                                    .padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                    Text(scan.predictedIssue, style = MaterialTheme.typography.bodyLarge, fontWeight = FontWeight.SemiBold)
                                    Text(
                                        text = listOfNotNull(scan.cropName, scan.createdAt.take(10)).joinToString(" • "),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = TextSecondary,
                                    )
                                    Text(
                                        text = if (lowConf) stringResource(R.string.dashboard_low_confidence_badge)
                                        else stringResource(R.string.dashboard_ai_screening_badge),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (lowConf) WarningAmber else GreenSecondary,
                                    )
                                }
                                scan.confidence?.let { conf ->
                                    Surface(
                                        shape = RoundedCornerShape(999.dp),
                                        color = if (lowConf) WarningAmber.copy(alpha = 0.12f) else LeafTint,
                                    ) {
                                        Text(
                                            text = "${(conf * 100).toInt()}%",
                                            style = MaterialTheme.typography.labelLarge,
                                            color = if (lowConf) WarningAmber else GreenPrimary,
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // SECTION J: FARM ACTIVITY / CALENDAR PREVIEW
        if (phase5State.calendarEvents.isNotEmpty() || pendingFollowUps.isNotEmpty()) {
            item(key = "calendar_preview") {
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenReports() },
                    shape = RoundedCornerShape(20.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.CalendarMonth, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(stringResource(R.string.farm_calendar_title), style = MaterialTheme.typography.titleMedium)
                        }
                        phase5State.calendarEvents.take(2).forEach { ev ->
                            Text("• ${ev.eventDate} — ${ev.title}", style = MaterialTheme.typography.bodyMedium)
                        }
                        pendingFollowUps.take(2).forEach { fu ->
                            Text("• ${fu.createdAt.take(10)} — ${fu.notes ?: fu.observedStatus}", style = MaterialTheme.typography.bodyMedium, color = WarningAmber)
                        }
                    }
                }
            }
        }

        // RECENT FARMS PREVIEW
        if (farmUiState.farms.isNotEmpty()) {
            item(key = "farms_header") {
                Text(stringResource(R.string.recent_activity), style = MaterialTheme.typography.titleLarge)
            }
            items(farmUiState.farms.take(2), key = { "farm_${it.id}" }) { farm ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenFarmDetail(farm) },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    border = BorderStroke(1.dp, OutlineSoft),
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
                            Icon(Icons.Rounded.Agriculture, contentDescription = null, tint = GreenPrimary)
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(farm.name, style = MaterialTheme.typography.titleMedium)
                            val loc = listOfNotNull(farm.village, farm.district, farm.state).joinToString(", ")
                            if (loc.isNotBlank()) {
                                Text(loc, style = MaterialTheme.typography.bodyMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                        farm.area?.let {
                            Text("$it ${farm.areaUnit}", style = MaterialTheme.typography.labelLarge, color = GreenPrimary)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun WeatherHeroCard(
    weather: WeatherSnapshot?,
    reduceMotion: Boolean,
) {
    val floatOffset by if (!reduceMotion) {
        val transition = rememberInfiniteTransition(label = "weather_float")
        transition.animateFloat(
            initialValue = -3f,
            targetValue = 3f,
            animationSpec = infiniteRepeatable(
                animation = tween(durationMillis = 2600),
                repeatMode = RepeatMode.Reverse,
            ),
            label = "weather_y",
        )
    } else {
        remember { mutableStateOf(0f) }
    }

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(GreenPrimary, Color(0xFF1A6B3B))))
            .padding(18.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = stringResource(R.string.weather_title),
                    style = MaterialTheme.typography.labelLarge,
                    color = GreenAccent,
                )
                if (weather != null && weather.available && weather.temperatureC != null) {
                    Text(
                        text = "${weather.temperatureC.toInt()}°C",
                        style = MaterialTheme.typography.headlineLarge,
                        color = Color.White,
                    )
                    weather.locationLabel?.takeIf { it.isNotBlank() }?.let { loc ->
                        Text(
                            text = loc,
                            style = MaterialTheme.typography.bodyMedium,
                            color = Color.White.copy(alpha = 0.9f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        weather.humidityPct?.let { hum ->
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Icon(Icons.Rounded.WaterDrop, contentDescription = null, tint = GreenAccent, modifier = Modifier.size(14.dp))
                                Text("${hum.toInt()}%", style = MaterialTheme.typography.labelMedium, color = Color.White)
                            }
                        }
                        weather.windKmh?.let { wind ->
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Icon(Icons.Rounded.Air, contentDescription = null, tint = GreenAccent, modifier = Modifier.size(14.dp))
                                Text("${wind.toInt()} km/h", style = MaterialTheme.typography.labelMedium, color = Color.White)
                            }
                        }
                    }
                    weather.fetchedAt?.takeIf { it.isNotBlank() }?.let { ts ->
                        Text(
                            text = "${stringResource(R.string.dashboard_updated_label)}: ${ts.take(16).replace("T", " ")}",
                            style = MaterialTheme.typography.labelMedium,
                            color = Color.White.copy(alpha = 0.72f),
                        )
                    }
                } else {
                    Text(
                        text = stringResource(R.string.weather_unavailable),
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White,
                    )
                    Text(
                        text = weather?.reason ?: stringResource(R.string.weather_coming_soon),
                        style = MaterialTheme.typography.bodyMedium,
                        color = Color.White.copy(alpha = 0.85f),
                    )
                }
            }
            Spacer(modifier = Modifier.width(12.dp))
            Image(
                painter = painterResource(id = R.drawable.dashboard_3d_weather_plant),
                contentDescription = stringResource(R.string.weather_title),
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(92.dp)
                    .graphicsLayer { translationY = floatOffset }
                    .clip(RoundedCornerShape(20.dp)),
            )
        }
    }
}

@Composable
private fun AnimatedMetricCard(
    icon: ImageVector,
    count: Int,
    label: String,
    subtitle: String?,
    reduceMotion: Boolean,
    modifier: Modifier = Modifier,
) {
    val displayedCount by if (reduceMotion) {
        remember(count) { mutableStateOf(count) }
    } else {
        animateIntAsState(targetValue = count, animationSpec = tween(450), label = "metric_count")
    }

    Card(
        modifier = modifier,
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        border = BorderStroke(1.dp, OutlineSoft),
    ) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(LeafTint),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
            }
            Text(
                text = "$displayedCount",
                style = MaterialTheme.typography.headlineMedium,
                color = TextPrimary,
                fontWeight = FontWeight.Bold,
            )
            Text(text = label, style = MaterialTheme.typography.labelLarge, color = TextSecondary)
            if (subtitle != null) {
                Text(
                    text = subtitle,
                    style = MaterialTheme.typography.labelMedium,
                    color = GreenSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun AiScannerHeroCard(onOpenScan: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(Brush.linearGradient(listOf(GreenSecondary, Color(0xFF15803D))))
            .padding(18.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = stringResource(R.string.dashboard_ai_card_title),
                    style = MaterialTheme.typography.titleLarge,
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                )
                Text(
                    text = stringResource(R.string.dashboard_ai_card_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = Color.White.copy(alpha = 0.92f),
                )
                Spacer(modifier = Modifier.height(2.dp))
                Button(
                    onClick = onOpenScan,
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = Color.White,
                        contentColor = GreenPrimary,
                    ),
                ) {
                    Icon(Icons.Rounded.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(stringResource(R.string.dashboard_scan_cta), fontWeight = FontWeight.Bold)
                }
            }
            Spacer(modifier = Modifier.width(12.dp))
            Image(
                painter = painterResource(id = R.drawable.dashboard_3d_leaf),
                contentDescription = stringResource(R.string.dashboard_ai_card_title),
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(88.dp)
                    .clip(RoundedCornerShape(20.dp)),
            )
        }
    }
}

@Composable
private fun QuickActionTile(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Card(
        modifier = modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(16.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        border = BorderStroke(1.dp, OutlineSoft),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(LeafTint),
                contentAlignment = Alignment.Center,
            ) {
                Icon(icon, contentDescription = label, tint = GreenPrimary, modifier = Modifier.size(20.dp))
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                color = TextPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
