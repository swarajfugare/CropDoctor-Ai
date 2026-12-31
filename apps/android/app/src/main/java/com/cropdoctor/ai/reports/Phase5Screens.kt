package com.cropdoctor.ai.reports

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.ui.platform.LocalContext
import com.cropdoctor.ai.notifications.NotificationPermissionHelper
import com.cropdoctor.ai.notifications.NotificationPermissionState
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CurrencyRupee
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.TipsAndUpdates
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.ConfirmDeleteDialog
import com.cropdoctor.ai.core.design.DashboardSkeleton
import com.cropdoctor.ai.core.design.EmptyStateCard
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.ErrorRed
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.GreenSecondary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.PremiumSurfaceCard
import com.cropdoctor.ai.core.design.PremiumTopHeader
import com.cropdoctor.ai.core.design.StatusBadgePill
import com.cropdoctor.ai.core.design.SuccessBanner
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.core.design.TextPrimary
import com.cropdoctor.ai.core.design.TextSecondary
import com.cropdoctor.ai.core.design.WarningAmber
import com.cropdoctor.ai.domain.model.AdvisoryItem
import com.cropdoctor.ai.domain.model.DiaryEntryItem
import com.cropdoctor.ai.domain.model.ExpenseItem
import com.cropdoctor.ai.domain.model.Farm
import com.cropdoctor.ai.domain.model.ScanReport
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val REPORT_TAB_RES = listOf(
    R.string.tab_overview,
    R.string.tab_scans,
    R.string.tab_diary,
    R.string.tab_expenses,
    R.string.tab_advisory,
)

@Composable
fun ReportsHubScreen(
    uiState: Phase5UiState,
    scans: List<ScanReport>,
    farms: List<Farm>,
    onRefresh: () -> Unit,
    onScanClick: (ScanReport) -> Unit,
    onAddDiary: (String, String, String, String?, () -> Unit) -> Unit,
    onDeleteDiary: (String) -> Unit,
    onAddExpense: (String, String, Double, String, String?, () -> Unit) -> Unit,
    onDeleteExpense: (String) -> Unit,
    onResolveFollowUp: (String) -> Unit,
) {
    var selectedTab by rememberSaveable { mutableIntStateOf(0) }
    var showAddDiary by remember { mutableStateOf(false) }
    var showAddExpense by remember { mutableStateOf(false) }
    var deletingDiary by remember { mutableStateOf<DiaryEntryItem?>(null) }
    var deletingExpense by remember { mutableStateOf<ExpenseItem?>(null) }
    var viewingAdvisory by remember { mutableStateOf<AdvisoryItem?>(null) }
    var advisoryQuery by rememberSaveable { mutableStateOf("") }
    val context = LocalContext.current
    var notifState by remember { mutableStateOf(NotificationPermissionHelper.getState(context)) }
    val notifLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission(),
    ) {
        NotificationPermissionHelper.markRequested(context)
        notifState = NotificationPermissionHelper.getState(context)
    }

    if (uiState.isLoading && uiState.overview == null && uiState.diaryEntries.isEmpty() && uiState.expenses.isEmpty()) {
        DashboardSkeleton()
        return
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(BackgroundSoft),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(key = "hub_header") {
            PremiumTopHeader(
                title = stringResource(R.string.reports_title),
                subtitle = stringResource(REPORT_TAB_RES[selectedTab]),
                trailing = {
                    androidx.compose.material3.Surface(
                        shape = CircleShape,
                        color = SurfaceWhite,
                        border = BorderStroke(1.dp, OutlineSoft),
                    ) {
                        IconButton(onClick = onRefresh, modifier = Modifier.padding(0.dp)) {
                            Icon(Icons.Rounded.Refresh, contentDescription = stringResource(R.string.refresh), tint = GreenPrimary)
                        }
                    }
                },
            )
        }

        item {
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                REPORT_TAB_RES.forEachIndexed { idx, resId ->
                    FilterChip(
                        selected = selectedTab == idx,
                        onClick = { selectedTab = idx },
                        label = { Text(stringResource(resId)) },
                    )
                }
            }
        }

        if (uiState.errorMessage != null) item { ErrorBanner(uiState.errorMessage, onRetry = onRefresh) }
        if (uiState.infoMessage != null) item { SuccessBanner(uiState.infoMessage) }

        when (selectedTab) {
            0 -> {
                // Overview KPIs + Real Bar Charts
                uiState.overview?.let { ov ->
                    item {
                        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(stringResource(R.string.farm_health_summary), style = MaterialTheme.typography.titleMedium)
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text("${stringResource(R.string.dashboard_farms)}: ${ov.totalFarms}")
                                    Text("${stringResource(R.string.dashboard_plots)}: ${ov.totalPlots}")
                                    Text("${stringResource(R.string.dashboard_active_crops)}: ${ov.totalCrops}")
                                }
                                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                    Text("${stringResource(R.string.dashboard_scans)}: ${ov.totalScans}")
                                    Text("${stringResource(R.string.follow_ups_title)}: ${ov.pendingFollowUps}")
                                }
                                Text(
                                    "${stringResource(R.string.total_expenses)}: ₹${"%.2f".format(ov.totalExpenses)}",
                                    style = MaterialTheme.typography.titleMedium,
                                    color = GreenPrimary,
                                )
                            }
                        }
                    }

                    // Farm-wise Scans Bar Chart
                    item {
                        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(stringResource(R.string.scans_by_farm), style = MaterialTheme.typography.titleMedium)
                                if (ov.scansByFarm.isEmpty()) {
                                    Text("No scan records yet.", style = MaterialTheme.typography.bodyMedium)
                                } else {
                                    val maxVal = ov.scansByFarm.maxOf { it.count }.coerceAtLeast(1)
                                    ov.scansByFarm.forEach { row ->
                                        BarRow(row.label, "${row.count}", row.count.toFloat() / maxVal)
                                    }
                                }
                            }
                        }
                    }

                    // Crop-wise Scans Bar Chart
                    if (ov.scansByCrop.isNotEmpty()) {
                        item {
                            Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Text(stringResource(R.string.scans_by_crop), style = MaterialTheme.typography.titleMedium)
                                    val maxCrop = ov.scansByCrop.maxOf { it.count }.coerceAtLeast(1)
                                    ov.scansByCrop.forEach { row ->
                                        BarRow(row.label, "${row.count}", row.count.toFloat() / maxCrop)
                                    }
                                }
                            }
                        }
                    }

                    // Expense Distribution Bar Chart
                    item {
                        Card(shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(stringResource(R.string.expenses_by_category), style = MaterialTheme.typography.titleMedium)
                                if (ov.expensesByCategory.isEmpty()) {
                                    Text("No expense records yet.", style = MaterialTheme.typography.bodyMedium)
                                } else {
                                    val maxAmt = ov.expensesByCategory.maxOf { it.total }.coerceAtLeast(1.0)
                                    ov.expensesByCategory.forEach { row ->
                                        BarRow(row.category, "₹${"%.0f".format(row.total)}", (row.total / maxAmt).toFloat())
                                    }
                                }
                            }
                        }
                    }
                }
                uiState.intelligence?.let { intel ->
                    item {
                        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(stringResource(R.string.smart_intelligence_title), style = MaterialTheme.typography.titleMedium)
                                Text(
                                    "${stringResource(R.string.total_farm_area_label)}: ${intel.totalFarmArea} ${intel.areaUnitSummary} • ${stringResource(R.string.active_crops_label)}: ${intel.activeCropsCount}",
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                Text(
                                    if (intel.weather.available) {
                                        "${stringResource(R.string.weather_label)}: ${intel.weather.locationLabel ?: ""} • ${intel.weather.temperatureC}°C • ${intel.weather.humidityPct ?: "-"}%"
                                    } else {
                                        "${stringResource(R.string.weather_label)}: ${intel.weather.reason ?: stringResource(R.string.weather_unavailable)}"
                                    },
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                intel.recommendations.take(2).forEach { rec ->
                                    Text("• ${rec.title}: ${rec.guidance}", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
                uiState.financeSummary?.let { fin ->
                    item {
                        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(stringResource(R.string.finance_summary_title), style = MaterialTheme.typography.titleMedium)
                                Text(
                                    "${stringResource(R.string.total_income_label)}: ${fin.currency} ${fin.totalIncome} • ${stringResource(R.string.net_balance_label)}: ${fin.currency} ${fin.netBalance}",
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                fin.cropProfitability.take(3).forEach { cp ->
                                    Text("• ${cp.cropName}: +${cp.income} / -${cp.expenses} = ${cp.netProfit}", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
                if (uiState.calendarEvents.isNotEmpty()) {
                    item {
                        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(stringResource(R.string.farm_calendar_title), style = MaterialTheme.typography.titleMedium)
                                uiState.calendarEvents.take(4).forEach { ev ->
                                    Text("• ${ev.eventDate} — ${ev.title}${ev.cropName?.let { " ($it)" } ?: ""}", style = MaterialTheme.typography.bodySmall)
                                }
                            }
                        }
                    }
                }
                if (uiState.followUps.isNotEmpty() && notifState != NotificationPermissionState.GRANTED) {
                    item {
                        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Text(stringResource(R.string.notification_perm_title), style = MaterialTheme.typography.titleMedium)
                                Text(
                                    stringResource(
                                        if (notifState == NotificationPermissionState.DENIED) R.string.notification_perm_denied
                                        else R.string.notification_perm_rationale,
                                    ),
                                    style = MaterialTheme.typography.bodyMedium,
                                )
                                if (notifState == NotificationPermissionState.NOT_REQUESTED && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                    Button(onClick = { notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }) {
                                        Text(stringResource(R.string.notification_perm_enable))
                                    }
                                }
                            }
                        }
                    }
                }
                if (uiState.followUps.isNotEmpty()) {
                    item { Text(stringResource(R.string.follow_ups_title), style = MaterialTheme.typography.titleLarge) }
                    items(uiState.followUps, key = { it.id }) { fu ->
                        Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = SurfaceWhite)) {
                            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text("Status: ${fu.observedStatus}", style = MaterialTheme.typography.titleMedium)
                                    fu.notes?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }
                                }
                                if (fu.observedStatus != "resolved") {
                                    IconButton(onClick = { onResolveFollowUp(fu.id) }) {
                                        Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = GreenPrimary)
                                    }
                                }
                            }
                        }
                    }
                }
            }
            1 -> {
                if (scans.isEmpty()) {
                    item { EmptyStateCard(Icons.Rounded.Assessment, stringResource(R.string.reports_title), stringResource(R.string.empty_reports)) }
                } else {
                    items(scans, key = { it.id }) { s ->
                        Card(
                            modifier = Modifier.fillMaxWidth().clickable { onScanClick(s) },
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                        ) {
                            Column(Modifier.padding(14.dp)) {
                                Text(s.predictedIssue.replace("_", " "), style = MaterialTheme.typography.titleMedium)
                                Text(listOfNotNull(s.cropName, s.createdAt.take(10)).joinToString(" • "), style = MaterialTheme.typography.bodyMedium)
                            }
                        }
                    }
                }
            }
            2 -> {
                item(key = "diary_add") {
                    Button(
                        onClick = { showAddDiary = true },
                        enabled = farms.isNotEmpty(),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null)
                        Text(stringResource(R.string.add_diary_entry))
                    }
                }
                if (uiState.diaryEntries.isEmpty()) {
                    item(key = "diary_empty") {
                        EmptyStateCard(
                            icon = Icons.Rounded.Book,
                            title = stringResource(R.string.dashboard_diary),
                            subtitle = stringResource(R.string.no_diary_entries),
                        )
                    }
                } else {
                    items(uiState.diaryEntries, key = { it.id }) { d ->
                        PremiumSurfaceCard {
                            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        StatusBadgePill(text = d.activityType, fgColor = GreenPrimary, bgColor = LeafTint)
                                        Text(d.activityDate, style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                                    }
                                    d.notes?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = TextPrimary) }
                                }
                                IconButton(onClick = { deletingDiary = d }) {
                                    Icon(Icons.Rounded.Delete, contentDescription = stringResource(R.string.delete), tint = ErrorRed)
                                }
                            }
                        }
                    }
                }
            }
            3 -> {
                item(key = "exp_add") {
                    Button(
                        onClick = { showAddExpense = true },
                        enabled = farms.isNotEmpty(),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Icon(Icons.Rounded.Add, contentDescription = null)
                        Text(stringResource(R.string.add_expense))
                    }
                }
                if (uiState.expenses.isNotEmpty()) {
                    item(key = "exp_summary") {
                        val totalSpent = uiState.expenses.sumOf { it.amount }
                        val byCategory = uiState.expenses.groupBy { it.category }.mapValues { (_, list) -> list.sumOf { it.amount } }
                        val maxCat = (byCategory.values.maxOrNull() ?: 1.0).coerceAtLeast(1.0)
                        PremiumSurfaceCard {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Text(stringResource(R.string.finance_summary_title), style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                Text(
                                    "${stringResource(R.string.total_expenses)}: ₹${"%.2f".format(totalSpent)}",
                                    style = MaterialTheme.typography.titleLarge,
                                    color = GreenPrimary,
                                )
                                byCategory.forEach { (cat, sum) ->
                                    BarRow(cat, "₹${"%.0f".format(sum)}", (sum / maxCat).toFloat())
                                }
                            }
                        }
                    }
                }
                if (uiState.expenses.isEmpty()) {
                    item(key = "exp_empty") {
                        EmptyStateCard(
                            icon = Icons.Rounded.CurrencyRupee,
                            title = stringResource(R.string.finance_summary_title),
                            subtitle = stringResource(R.string.no_expenses_yet),
                        )
                    }
                } else {
                    items(uiState.expenses, key = { it.id }) { e ->
                        PremiumSurfaceCard {
                            Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                        StatusBadgePill(text = e.category, fgColor = GreenPrimary, bgColor = LeafTint)
                                        Text("₹${"%.2f".format(e.amount)}", style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                    }
                                    Text("${e.expenseDate}${e.notes?.let { " • $it" } ?: ""}", style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                                }
                                IconButton(onClick = { deletingExpense = e }) {
                                    Icon(Icons.Rounded.Delete, contentDescription = stringResource(R.string.delete), tint = ErrorRed)
                                }
                            }
                        }
                    }
                }
            }
            4 -> {
                if (uiState.advisories.isNotEmpty()) {
                    item {
                        OutlinedTextField(
                            value = advisoryQuery,
                            onValueChange = { advisoryQuery = it },
                            placeholder = { Text(stringResource(R.string.search_advisories_hint)) },
                            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth(),
                            shape = RoundedCornerShape(14.dp),
                        )
                    }
                }
                val filteredAdvisories = uiState.advisories.filter { adv ->
                    val q = advisoryQuery.trim().lowercase()
                    q.isEmpty() ||
                        adv.title.lowercase().contains(q) ||
                        adv.cropName.lowercase().contains(q) ||
                        adv.diseaseName.lowercase().contains(q)
                }
                if (uiState.advisories.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Rounded.TipsAndUpdates,
                            title = stringResource(R.string.reviewed_advisories_title),
                            subtitle = stringResource(R.string.no_reviewed_advisory),
                        )
                    }
                } else if (filteredAdvisories.isEmpty()) {
                    item { Text(stringResource(R.string.no_matching_results), style = MaterialTheme.typography.bodyMedium) }
                } else {
                    items(filteredAdvisories, key = { it.id }) { adv ->
                        PremiumSurfaceCard(onClick = { viewingAdvisory = adv }) {
                            Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                    StatusBadgePill(text = adv.cropName, fgColor = GreenPrimary, bgColor = LeafTint)
                                    StatusBadgePill(text = adv.diseaseName, fgColor = GreenSecondary, bgColor = GreenSecondary.copy(alpha = 0.12f))
                                }
                                Text(adv.title, style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                                Text(adv.content, style = MaterialTheme.typography.bodyMedium, color = TextSecondary, maxLines = 3)
                                adv.safetyNote?.let { Text("Safety: $it", style = MaterialTheme.typography.labelMedium, color = WarningAmber) }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showAddDiary && farms.isNotEmpty()) {
        AddDiaryDialog(
            farms = farms,
            onDismiss = { showAddDiary = false },
            onSave = { fid, act, dt, notes -> onAddDiary(fid, act, dt, notes) { showAddDiary = false } },
        )
    }

    if (showAddExpense && farms.isNotEmpty()) {
        AddExpenseDialog(
            farms = farms,
            onDismiss = { showAddExpense = false },
            onSave = { fid, cat, amt, dt, notes -> onAddExpense(fid, cat, amt, dt, notes) { showAddExpense = false } },
        )
    }

    deletingDiary?.let { target ->
        ConfirmDeleteDialog(
            title = stringResource(R.string.delete_diary_title),
            message = stringResource(R.string.delete_record_confirm),
            onConfirm = {
                onDeleteDiary(target.id)
                deletingDiary = null
            },
            onDismiss = { deletingDiary = null },
        )
    }

    deletingExpense?.let { target ->
        ConfirmDeleteDialog(
            title = stringResource(R.string.delete_expense_title),
            message = stringResource(R.string.delete_record_confirm),
            onConfirm = {
                onDeleteExpense(target.id)
                deletingExpense = null
            },
            onDismiss = { deletingExpense = null },
        )
    }

    viewingAdvisory?.let { adv ->
        AlertDialog(
            onDismissRequest = { viewingAdvisory = null },
            title = { Text(stringResource(R.string.advisory_detail_title)) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(adv.title, style = MaterialTheme.typography.titleMedium)
                    Text("${adv.cropName} • ${adv.diseaseName}", style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
                    Text("${stringResource(R.string.symptoms_label)}: ${adv.symptoms}", style = MaterialTheme.typography.bodyMedium)
                    adv.prevention?.let { Text("${stringResource(R.string.prevention_label)}: $it", style = MaterialTheme.typography.bodyMedium) }
                    Text(adv.content, style = MaterialTheme.typography.bodyMedium)
                    adv.safetyNote?.let { Text("${stringResource(R.string.safety_note_label)}: $it", style = MaterialTheme.typography.bodyMedium) }
                    Text(adv.updatedAt.take(10), style = MaterialTheme.typography.labelMedium)
                }
            },
            confirmButton = {
                Button(onClick = { viewingAdvisory = null }) { Text(stringResource(R.string.cancel)) }
            },
        )
    }
}

@Composable
private fun BarRow(label: String, valueText: String, fraction: Float) {
    Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, style = MaterialTheme.typography.bodyMedium)
            Text(valueText, style = MaterialTheme.typography.labelMedium, color = GreenPrimary)
        }
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(4.dp))
                .background(LeafTint),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(fraction.coerceIn(0.03f, 1f))
                    .height(8.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(GreenPrimary),
            )
        }
    }
}

@Composable
private fun AddDiaryDialog(
    farms: List<Farm>,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String?) -> Unit,
) {
    val today = remember { SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date()) }
    var selectedFarmId by rememberSaveable { mutableStateOf(farms.first().id) }
    var activity by rememberSaveable { mutableStateOf("Irrigation") }
    var date by rememberSaveable { mutableStateOf(today) }
    var notes by rememberSaveable { mutableStateOf("") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.add_diary_entry)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    farms.forEach { f ->
                        FilterChip(
                            selected = selectedFarmId == f.id,
                            onClick = { selectedFarmId = f.id },
                            label = { Text(f.name) },
                        )
                    }
                }
                OutlinedTextField(activity, { activity = it }, label = { Text(stringResource(R.string.activity_label)) }, singleLine = true)
                OutlinedTextField(date, { date = it }, label = { Text(stringResource(R.string.date_iso_label)) }, singleLine = true)
                OutlinedTextField(notes, { notes = it }, label = { Text(stringResource(R.string.notes_label)) })
            }
        },
        confirmButton = { Button(onClick = { onSave(selectedFarmId, activity, date, notes) }) { Text(stringResource(R.string.save)) } },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}

@Composable
private fun AddExpenseDialog(
    farms: List<Farm>,
    onDismiss: () -> Unit,
    onSave: (String, String, Double, String, String?) -> Unit,
) {
    val today = remember { SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date()) }
    var selectedFarmId by rememberSaveable { mutableStateOf(farms.first().id) }
    var category by rememberSaveable { mutableStateOf("Seeds") }
    var amount by rememberSaveable { mutableStateOf("") }
    var date by rememberSaveable { mutableStateOf(today) }
    var notes by rememberSaveable { mutableStateOf("") }
    var amountError by remember { mutableStateOf<String?>(null) }
    val invalidAmountText = stringResource(R.string.invalid_amount_error)

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.add_expense)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    farms.forEach { f ->
                        FilterChip(
                            selected = selectedFarmId == f.id,
                            onClick = { selectedFarmId = f.id },
                            label = { Text(f.name) },
                        )
                    }
                }
                OutlinedTextField(category, { category = it }, label = { Text(stringResource(R.string.category_label)) }, singleLine = true)
                OutlinedTextField(
                    amount,
                    {
                        amount = it
                        amountError = null
                    },
                    label = { Text(stringResource(R.string.amount_inr)) },
                    isError = amountError != null,
                    singleLine = true,
                )
                amountError?.let { Text(it, color = ErrorRed, style = MaterialTheme.typography.labelMedium) }
                OutlinedTextField(date, { date = it }, label = { Text(stringResource(R.string.date_iso_label)) }, singleLine = true)
                OutlinedTextField(notes, { notes = it }, label = { Text(stringResource(R.string.notes_label)) })
            }
        },
        confirmButton = {
            Button(onClick = {
                val parsed = amount.trim().toDoubleOrNull()
                if (parsed == null || parsed <= 0.0) {
                    amountError = invalidAmountText
                    return@Button
                }
                onSave(selectedFarmId, category, parsed, date, notes)
            }) { Text(stringResource(R.string.save)) }
        },
        dismissButton = { OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) } },
    )
}
