package com.cropdoctor.ai.dashboard

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Agriculture
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.TipsAndUpdates
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.DashboardSkeleton
import com.cropdoctor.ai.core.design.ErrorRed
import com.cropdoctor.ai.core.design.GreenAccent
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.GreenSecondary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.StatusPill
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.WarningAmber
import com.cropdoctor.ai.core.network.BackendConnectionState
import com.cropdoctor.ai.core.network.BackendHealthStatus
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.ScanReport
import com.cropdoctor.ai.domain.model.SyncStatus
import com.cropdoctor.ai.farm.FarmUiState
import com.cropdoctor.ai.reports.Phase5UiState
import com.cropdoctor.ai.scanner.ScanUiState
import java.util.Calendar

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

    val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
    val greeting = when {
        hour < 12 -> stringResource(R.string.greeting_morning)
        hour < 17 -> stringResource(R.string.greeting_afternoon)
        else -> stringResource(R.string.greeting_evening)
    }
    val displayName = farmerName?.takeIf { it.isNotBlank() } ?: stringResource(R.string.farmer_default_name)

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        // Hero greeting card
        item {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(24.dp))
                    .background(Brush.linearGradient(listOf(GreenPrimary, GreenSecondary, GreenAccent)))
                    .padding(20.dp),
            ) {
                Column {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .clip(CircleShape)
                                    .background(Color(0xFFF7FAF7)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Image(
                                    painter = painterResource(id = R.drawable.cropdoctor_brand_symbol),
                                    contentDescription = stringResource(R.string.app_name),
                                    contentScale = ContentScale.Fit,
                                    modifier = Modifier.size(22.dp),
                                )
                            }
                            Text(
                                text = stringResource(R.string.app_name),
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                            )
                        }
                        StatusPill(
                            isOnline = isOnline,
                            syncStatus = if (farmUiState.pendingSyncCount > 0) SyncStatus.PENDING else SyncStatus.SYNCED,
                            pendingCount = farmUiState.pendingSyncCount,
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(greeting, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.9f))
                    Text(displayName, style = MaterialTheme.typography.headlineMedium, color = Color.White)
                    Spacer(modifier = Modifier.height(16.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        val totalScans = phase5State.overview?.totalScans ?: scanState.scans.size
                        StatTile(Icons.Rounded.Agriculture, "${farmUiState.farms.size}", stringResource(R.string.dashboard_farms), Modifier.weight(1f))
                        StatTile(Icons.Rounded.GridView, "${farmUiState.totalPlots}", stringResource(R.string.dashboard_plots), Modifier.weight(1f))
                        StatTile(Icons.Rounded.Eco, "${farmUiState.activeCrops}", stringResource(R.string.dashboard_active_crops), Modifier.weight(1f))
                        StatTile(Icons.Rounded.CameraAlt, "$totalScans", stringResource(R.string.dashboard_scans), Modifier.weight(1f))
                    }
                }
            }
        }

        // Real Backend & AI Model Connection Status Card
        item {
            val (label, tint) = when (healthStatus.state) {
                BackendConnectionState.CONNECTED -> stringResource(R.string.server_connected) to GreenPrimary
                BackendConnectionState.CHECKING -> stringResource(R.string.server_checking) to GreenSecondary
                BackendConnectionState.NO_INTERNET -> stringResource(R.string.server_no_internet) to WarningAmber
                BackendConnectionState.BACKEND_UNREACHABLE -> stringResource(R.string.server_unreachable) to ErrorRed
                BackendConnectionState.BACKEND_UNHEALTHY -> stringResource(R.string.server_unhealthy) to ErrorRed
            }
            Card(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onRetryHealth() },
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            ) {
                Row(
                    modifier = Modifier.padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Server: $label", style = MaterialTheme.typography.titleMedium, color = tint)
                        val aiLine = if (healthStatus.state == BackendConnectionState.CONNECTED) {
                            if (healthStatus.aiModelReady) "AI model: ready (${healthStatus.modelVersion ?: "loaded"})"
                            else "AI model: not loaded"
                        } else {
                            "${healthStatus.detail ?: "Tap to retry"} • Tap to retry"
                        }
                        Text(aiLine, style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }

        // Quick Actions (Farmer Workflows)
        item {
            Text(stringResource(R.string.quick_actions), style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                QuickActionCard(Icons.Rounded.Add, stringResource(R.string.add_farm), onAddFarm, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.Agriculture, stringResource(R.string.my_farm), onOpenMyFarm, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.CameraAlt, stringResource(R.string.scan_crop_upcoming), onOpenScan, Modifier.weight(1f))
            }
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                QuickActionCard(Icons.Rounded.Assessment, stringResource(R.string.quick_reports), onOpenReports, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.Book, stringResource(R.string.quick_diary), onOpenReports, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.CurrencyRupee, stringResource(R.string.quick_expenses), onOpenReports, Modifier.weight(1f))
            }
        }

        // Healthy & Affected Scan Summary (computed strictly from actual scans)
        if (scanState.scans.isNotEmpty()) {
            item {
                val healthyCount = scanState.scans.count { it.predictedIssue.contains("healthy", ignoreCase = true) }
                val affectedCount = scanState.scans.size - healthyCount
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Card(
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(stringResource(R.string.healthy_scans_label), style = MaterialTheme.typography.labelMedium)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("$healthyCount", style = MaterialTheme.typography.titleLarge, color = GreenPrimary, fontWeight = FontWeight.Bold)
                        }
                    }
                    Card(
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(16.dp),
                        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                    ) {
                        Column(modifier = Modifier.padding(14.dp)) {
                            Text(stringResource(R.string.affected_scans_label), style = MaterialTheme.typography.labelMedium)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("$affectedCount", style = MaterialTheme.typography.titleLarge, color = WarningAmber, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        // Real Recent Scans
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(stringResource(R.string.recent_scans), style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(8.dp))
                    if (scanState.scans.isEmpty()) {
                        Text(stringResource(R.string.no_scans_yet), style = MaterialTheme.typography.bodyMedium)
                    } else {
                        scanState.scans.take(3).forEach { scan ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onOpenScanDetail(scan) }
                                    .padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(scan.predictedIssue, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold)
                                    Text(scan.cropName ?: "—", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                scan.confidence?.let { conf ->
                                    Text("${(conf * 100).toInt()}%", style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Upcoming Follow-up Reminders (real records)
        val pendingFollowUps = phase5State.followUps.filter { !it.observedStatus.equals("resolved", ignoreCase = true) }
        if (pendingFollowUps.isNotEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenReports() },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = WarningAmber, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(stringResource(R.string.dashboard_follow_ups), style = MaterialTheme.typography.titleMedium)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        pendingFollowUps.take(2).forEach { fu ->
                            Text("• ${fu.observedStatus}: ${fu.notes ?: fu.createdAt.take(10)}", style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }

        // Important Published Advisories
        if (phase5State.advisories.isNotEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenReports() },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.TipsAndUpdates, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(stringResource(R.string.dashboard_advisories), style = MaterialTheme.typography.titleMedium)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        phase5State.advisories.take(2).forEach { adv ->
                            Text("• ${adv.title} (${adv.cropName})", style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }

        // Recent Farming Diary Activities
        if (phase5State.diaryEntries.isNotEmpty()) {
            item {
                Card(
                    modifier = Modifier.fillMaxWidth().clickable { onOpenReports() },
                    shape = RoundedCornerShape(18.dp),
                    colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                ) {
                    Column(modifier = Modifier.padding(16.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Rounded.Book, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(stringResource(R.string.dashboard_diary), style = MaterialTheme.typography.titleMedium)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        phase5State.diaryEntries.take(2).forEach { entry ->
                            Text("• ${entry.activityType} (${entry.activityDate})", style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }

        // Recent Farms
        item {
            Text(stringResource(R.string.recent_activity), style = MaterialTheme.typography.titleLarge)
        }
        if (farmUiState.farms.isEmpty()) {
            item {
                Text(stringResource(R.string.empty_farms_subtitle), style = MaterialTheme.typography.bodyMedium)
            }
        } else {
            items(farmUiState.farms.take(3), key = { it.id }) { farm ->
                Card(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onOpenFarmDetail(farm) },
                    shape = RoundedCornerShape(16.dp),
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
                            Icon(Icons.Rounded.Agriculture, contentDescription = null, tint = GreenPrimary)
                        }
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(farm.name, style = MaterialTheme.typography.titleMedium)
                            val loc = listOfNotNull(farm.village, farm.district, farm.state).joinToString(", ")
                            if (loc.isNotBlank()) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Rounded.LocationOn, contentDescription = null, modifier = Modifier.size(13.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                    Spacer(modifier = Modifier.width(3.dp))
                                    Text(loc, style = MaterialTheme.typography.bodyMedium)
                                }
                            }
                        }
                        farm.area?.let {
                            Text("$it ${farm.areaUnit}", style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun StatTile(icon: ImageVector, value: String, label: String, modifier: Modifier = Modifier) {
    Surface(
        modifier = modifier,
        shape = RoundedCornerShape(16.dp),
        color = Color.White.copy(alpha = 0.16f),
    ) {
        Column(modifier = Modifier.padding(12.dp), horizontalAlignment = Alignment.Start) {
            Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(18.dp))
            Spacer(modifier = Modifier.height(6.dp))
            Text(value, style = MaterialTheme.typography.titleLarge, color = Color.White, fontWeight = FontWeight.Bold)
            Text(label, style = MaterialTheme.typography.labelMedium, color = Color.White.copy(alpha = 0.9f))
        }
    }
}

@Composable
private fun QuickActionCard(
    icon: ImageVector,
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    muted: Boolean = false,
) {
    Card(
        modifier = modifier.clickable(onClick = onClick),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = if (muted) LeafTint.copy(alpha = 0.7f) else SurfaceWhite),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 14.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(icon, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(24.dp))
            Spacer(modifier = Modifier.height(8.dp))
            Text(label, style = MaterialTheme.typography.labelMedium, maxLines = 2)
        }
    }
}
