package com.cropdoctor.ai.dashboard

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
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.Cloud
import androidx.compose.material.icons.rounded.Eco
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.LocationOn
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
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
import com.cropdoctor.ai.domain.model.SyncStatus
import com.cropdoctor.ai.farm.FarmUiState
import java.util.Calendar

@Composable
fun DashboardScreen(
    farmerName: String?,
    farmUiState: FarmUiState,
    isOnline: Boolean,
    healthStatus: BackendHealthStatus,
    onRetryHealth: () -> Unit,
    onAddFarm: () -> Unit,
    onOpenMyFarm: () -> Unit,
    onOpenScan: () -> Unit,
    onOpenFarmDetail: (Farm) -> Unit,
) {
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
                        Column(modifier = Modifier.weight(1f)) {
                            Text(greeting, style = MaterialTheme.typography.bodyMedium, color = Color.White.copy(alpha = 0.9f))
                            Text(displayName, style = MaterialTheme.typography.headlineMedium, color = Color.White)
                        }
                        StatusPill(
                            isOnline = isOnline,
                            syncStatus = if (farmUiState.pendingSyncCount > 0) SyncStatus.PENDING else SyncStatus.SYNCED,
                            pendingCount = farmUiState.pendingSyncCount,
                        )
                    }
                    Spacer(modifier = Modifier.height(16.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        StatTile(Icons.Rounded.Agriculture, "${farmUiState.farms.size}", stringResource(R.string.dashboard_farms), Modifier.weight(1f))
                        StatTile(Icons.Rounded.GridView, "${farmUiState.totalPlots}", stringResource(R.string.dashboard_plots), Modifier.weight(1f))
                        StatTile(Icons.Rounded.Eco, "${farmUiState.activeCrops}", stringResource(R.string.dashboard_active_crops), Modifier.weight(1f))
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

        // Quick Actions
        item {
            Text(stringResource(R.string.quick_actions), style = MaterialTheme.typography.titleLarge)
            Spacer(modifier = Modifier.height(10.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                QuickActionCard(Icons.Rounded.Add, stringResource(R.string.add_farm), onAddFarm, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.Agriculture, stringResource(R.string.my_farm), onOpenMyFarm, Modifier.weight(1f))
                QuickActionCard(Icons.Rounded.CameraAlt, stringResource(R.string.scan_crop_upcoming), onOpenScan, Modifier.weight(1f))
            }
        }

        // Weather honest placeholder
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            ) {
                Row(
                    modifier = Modifier.padding(16.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(CircleShape)
                            .background(LeafTint),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(Icons.Rounded.Cloud, contentDescription = null, tint = GreenPrimary)
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(stringResource(R.string.weather_title), style = MaterialTheme.typography.titleMedium)
                        Text(stringResource(R.string.weather_coming_soon), style = MaterialTheme.typography.bodyMedium)
                    }
                }
            }
        }

        // Recent Scans honest note
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(18.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
            ) {
                Column(modifier = Modifier.padding(16.dp)) {
                    Text(stringResource(R.string.recent_scans), style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(stringResource(R.string.no_scans_yet), style = MaterialTheme.typography.bodyMedium)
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
