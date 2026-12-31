package com.cropdoctor.ai.scanner

import android.content.Intent
import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.HealthAndSafety
import androidx.compose.material.icons.rounded.LinkOff
import androidx.compose.material.icons.rounded.MedicalServices
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Spa
import androidx.compose.material.icons.rounded.WarningAmber
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SuggestionChip
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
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
import com.cropdoctor.ai.domain.model.ScanReport

@Composable
fun ScanReportDetailScreen(
    report: ScanReport,
    languageCode: String,
    isLoadingDetail: Boolean,
    isSendingChat: Boolean,
    isSharing: Boolean,
    feedbackSubmitted: Boolean,
    infoMessage: String?,
    errorMessage: String?,
    onBack: () -> Unit,
    onEnsureLocalized: (String, String) -> Unit,
    onFeedback: (String) -> Unit,
    onToggleChecklist: (String, Boolean) -> Unit,
    onSendChat: (String) -> Unit,
    onCreateShare: (onReady: (String?) -> Unit) -> Unit,
    onRevokeShare: () -> Unit,
) {
    val context = LocalContext.current
    LaunchedEffect(report.id, languageCode) {
        onEnsureLocalized(report.id, languageCode)
    }

    val detail = report.detailedReport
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

    val severityColor = when (detail?.severityLevel?.lowercase()) {
        "critical", "high" -> ErrorRed
        "moderate" -> WarningAmber
        "low" -> GreenSecondary
        else -> TextSecondary
    }

    var expandExplanation by rememberSaveable { mutableStateOf(true) }
    var expandTreatment by rememberSaveable { mutableStateOf(true) }
    var expandTechnical by rememberSaveable { mutableStateOf(false) }
    var chatInput by rememberSaveable { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // SECTION A: PREMIUM REPORT HEADER
        PremiumTopHeader(
            title = stringResource(R.string.scan_detail_title),
            subtitle = report.createdAt.take(10),
            onBack = onBack,
            trailing = {
                Surface(
                    shape = CircleShape,
                    color = SurfaceWhite,
                    border = BorderStroke(1.dp, OutlineSoft),
                ) {
                    IconButton(
                        enabled = !isSharing,
                        onClick = {
                            onCreateShare { shareUrl ->
                                val imgUri = ScanShareImageGenerator.generateShareableImageUri(
                                    context = context,
                                    report = report,
                                    shareUrl = shareUrl,
                                )
                                val shareText = buildString {
                                    append("CropDoctor AI — ")
                                    append(detail?.localizedTitle?.takeIf { it.isNotBlank() }
                                        ?: report.predictedIssue.replace("_", " "))
                                    report.cropName?.let { append(" ($it)") }
                                    detail?.severityLevel?.let { append("\nSeverity: $it") }
                                    detail?.summary?.takeIf { it.isNotBlank() }?.let { append("\n\n$it") }
                                    detail?.immediateActions?.take(2)?.takeIf { it.isNotEmpty() }?.let { acts ->
                                        append("\n\nActions:\n")
                                        acts.forEach { append("• $it\n") }
                                    }
                                    append("\n${detail?.safetyDisclaimer ?: report.limitations}")
                                    shareUrl?.let { append("\n\nFull Report: $it") }
                                }
                                val intent = Intent(Intent.ACTION_SEND).apply {
                                    if (imgUri != null) {
                                        type = "image/png"
                                        putExtra(Intent.EXTRA_STREAM, imgUri)
                                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                                    } else {
                                        type = "text/plain"
                                    }
                                    putExtra(Intent.EXTRA_TEXT, shareText)
                                }
                                context.startActivity(Intent.createChooser(intent, null))
                            }
                        },
                        modifier = Modifier.size(40.dp),
                    ) {
                        if (isSharing) {
                            CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = GreenPrimary)
                        } else {
                            Icon(Icons.Rounded.Share, contentDescription = stringResource(R.string.share_report), tint = GreenPrimary)
                        }
                    }
                }
            },
        )

        if (isLoadingDetail) {
            LinearProgressIndicator(modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(999.dp)), color = GreenSecondary)
        }
        if (errorMessage != null) ErrorBanner(errorMessage)
        if (infoMessage != null) SuccessBanner(infoMessage)

        // SECTION B: CROP IMAGE & DIAGNOSIS
        if (!report.signedImageUrl.isNullOrBlank()) {
            AsyncImage(
                model = report.signedImageUrl,
                contentDescription = report.cropName ?: stringResource(R.string.scan_detail_title),
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(220.dp)
                    .clip(RoundedCornerShape(20.dp)),
            )
        }

        // SECTION C: CLEAR DIAGNOSIS SUMMARY (No raw model IDs here!)
        PremiumSurfaceCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = detail?.localizedTitle?.takeIf { it.isNotBlank() }
                            ?: if (isUnknown) stringResource(R.string.unable_to_identify)
                            else report.predictedIssue.replace("_", " "),
                        style = MaterialTheme.typography.titleLarge,
                        color = TextPrimary,
                        modifier = Modifier.weight(1f),
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    StatusBadgePill(text = badgeText, fgColor = badgeFg, bgColor = badgeBg)
                }

                detail?.scientificName?.takeIf { it.isNotBlank() }?.let { sci ->
                    Text(text = sci, style = MaterialTheme.typography.bodyMedium, fontStyle = FontStyle.Italic, color = TextSecondary)
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    report.cropName?.takeIf { it.isNotBlank() }?.let {
                        StatusBadgePill(text = it, fgColor = GreenPrimary, bgColor = LeafTint)
                    }
                    detail?.category?.takeIf { it.isNotBlank() }?.let {
                        StatusBadgePill(text = it, fgColor = GreenSecondary, bgColor = GreenSecondary.copy(alpha = 0.12f))
                    }
                    detail?.severityLevel?.takeIf { it.isNotBlank() }?.let { sev ->
                        StatusBadgePill(
                            text = "${stringResource(R.string.report_severity_label)}: $sev",
                            fgColor = severityColor,
                            bgColor = severityColor.copy(alpha = 0.12f),
                        )
                    }
                }

                detail?.affectedPart?.takeIf { it.isNotBlank() }?.let { part ->
                    Text(
                        text = "${stringResource(R.string.report_affected_part_label)}: $part",
                        style = MaterialTheme.typography.labelLarge,
                        color = TextSecondary,
                    )
                }

                Text(
                    text = detail?.summary?.takeIf { it.isNotBlank() } ?: report.limitations,
                    style = MaterialTheme.typography.bodyLarge,
                    color = TextPrimary,
                )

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
                        detail?.confidenceExplanation?.takeIf { it.isNotBlank() }?.let { exp ->
                            Text(text = exp, style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                        }
                    }
                }
            }
        }

        // FEEDBACK NEAR TOP (Requirement 8)
        PremiumSurfaceCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(stringResource(R.string.report_feedback_question), style = MaterialTheme.typography.titleMedium, color = TextPrimary)
                if (feedbackSubmitted) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
                        Text(stringResource(R.string.feedback_helpful), style = MaterialTheme.typography.bodyMedium, color = GreenPrimary)
                    }
                } else {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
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

        // SECTION 5: COMPLETE DISEASE EXPLANATION (Expandable)
        if (detail != null) {
            PremiumSurfaceCard(
                modifier = Modifier.animateContentSize(),
                onClick = { expandExplanation = !expandExplanation },
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text(stringResource(R.string.report_disease_explanation_title), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                        Icon(if (expandExplanation) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, contentDescription = null, tint = TextSecondary)
                    }
                    if (expandExplanation) {
                        if (detail.problemOverview.isNotBlank()) {
                            Text(detail.problemOverview, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                        }
                        if (detail.severityReason.isNotBlank()) {
                            Text("${stringResource(R.string.report_severity_label)}: ${detail.severityReason}", style = MaterialTheme.typography.bodyMedium, color = severityColor)
                        }
                        BulletSection(stringResource(R.string.symptoms_label), detail.symptoms)
                        BulletSection(stringResource(R.string.report_causes_label), detail.possibleCauses)
                        BulletSection(stringResource(R.string.report_impact_label), detail.cropImpact)
                    }
                }
            }

            // SECTION 6: TREATMENT & MEDICINE RECOMMENDATIONS (Expandable)
            PremiumSurfaceCard(
                modifier = Modifier.animateContentSize(),
                onClick = { expandTreatment = !expandTreatment },
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Icon(Icons.Rounded.MedicalServices, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(18.dp))
                            Text(stringResource(R.string.report_treatment_title), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                        }
                        Icon(if (expandTreatment) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, contentDescription = null, tint = TextSecondary)
                    }
                    if (expandTreatment) {
                        BulletSection(stringResource(R.string.report_immediate_actions_title), detail.immediateActions)
                        if (detail.organicTreatments.isNotEmpty()) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                Icon(Icons.Rounded.Spa, contentDescription = null, tint = GreenSecondary, modifier = Modifier.size(16.dp))
                                Text(stringResource(R.string.report_organic_title), style = MaterialTheme.typography.labelLarge, color = GreenPrimary)
                            }
                            detail.organicTreatments.forEach { Text("• $it", style = MaterialTheme.typography.bodyMedium, color = TextPrimary) }
                        }
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = WarningAmber.copy(alpha = 0.08f),
                            border = BorderStroke(1.dp, WarningAmber.copy(alpha = 0.35f)),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Icon(Icons.Rounded.HealthAndSafety, contentDescription = null, tint = WarningAmber, modifier = Modifier.size(18.dp))
                                    Text(stringResource(R.string.report_chemical_title), style = MaterialTheme.typography.labelLarge, color = TextPrimary)
                                }
                                if (detail.chemicalGuidance.applicable) {
                                    detail.chemicalGuidance.activeIngredient?.let { Text("• $it", style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.SemiBold) }
                                    detail.chemicalGuidance.purpose?.let { Text("• $it", style = MaterialTheme.typography.bodyMedium) }
                                    detail.chemicalGuidance.applicationMethod?.let { Text("• $it", style = MaterialTheme.typography.bodyMedium) }
                                }
                                if (detail.chemicalGuidance.note.isNotBlank()) {
                                    Text(detail.chemicalGuidance.note, style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
                                }
                                detail.chemicalGuidance.safetyPrecautions.forEach { p ->
                                    Text("• $p", style = MaterialTheme.typography.bodyMedium, color = TextSecondary)
                                }
                                if (detail.chemicalGuidance.expertConsultationAdvice.isNotBlank()) {
                                    Text(detail.chemicalGuidance.expertConsultationAdvice, style = MaterialTheme.typography.labelMedium, color = WarningAmber)
                                }
                            }
                        }
                    }
                }
            }

            // SECTION 7: YOUR NEXT ACTION PLAN (Interactive Persisted Checklist)
            PremiumSurfaceCard {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(stringResource(R.string.report_action_plan_title), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                    ChecklistGroup(
                        title = stringResource(R.string.report_plan_immediate),
                        prefix = "imm",
                        items = detail.nextActionPlan.immediate,
                        checkedMap = report.actionChecklist,
                        onToggle = onToggleChecklist,
                    )
                    ChecklistGroup(
                        title = stringResource(R.string.report_plan_3_days),
                        prefix = "3d",
                        items = detail.nextActionPlan.next3Days,
                        checkedMap = report.actionChecklist,
                        onToggle = onToggleChecklist,
                    )
                    ChecklistGroup(
                        title = stringResource(R.string.report_plan_7_days),
                        prefix = "7d",
                        items = detail.nextActionPlan.next7Days,
                        checkedMap = report.actionChecklist,
                        onToggle = onToggleChecklist,
                    )
                    if (detail.nextActionPlan.followUp.isNotBlank()) {
                        Text(
                            text = "${stringResource(R.string.report_plan_followup)}: ${detail.nextActionPlan.followUp}",
                            style = MaterialTheme.typography.labelLarge,
                            color = GreenSecondary,
                        )
                    }
                }
            }
        }

        // SECTION 9: REPORT-SPECIFIC AI CHAT ("Ask AI About This Report")
        PremiumSurfaceCard {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = GreenSecondary, modifier = Modifier.size(20.dp))
                    Text(stringResource(R.string.report_ask_ai_title), style = MaterialTheme.typography.titleMedium, color = GreenPrimary)
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                    listOf(
                        stringResource(R.string.report_q_why),
                        stringResource(R.string.report_q_prevent),
                        stringResource(R.string.report_q_rescan),
                    ).forEach { quickQ ->
                        SuggestionChip(
                            onClick = { if (!isSendingChat) onSendChat(quickQ) },
                            label = { Text(quickQ) },
                        )
                    }
                }

                report.chatHistory.forEach { msg ->
                    val isUser = msg.role == "user"
                    Box(
                        modifier = Modifier.fillMaxWidth(),
                        contentAlignment = if (isUser) Alignment.CenterEnd else Alignment.CenterStart,
                    ) {
                        Surface(
                            shape = RoundedCornerShape(14.dp),
                            color = if (isUser) GreenPrimary else LeafTint,
                            border = if (isUser) null else BorderStroke(1.dp, OutlineSoft),
                        ) {
                            Text(
                                text = msg.message,
                                style = MaterialTheme.typography.bodyMedium,
                                color = if (isUser) Color.White else TextPrimary,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            )
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = chatInput,
                        onValueChange = { chatInput = it },
                        placeholder = { Text(stringResource(R.string.report_ask_ai_hint)) },
                        enabled = !isSendingChat,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(14.dp),
                        maxLines = 3,
                    )
                    Surface(
                        shape = CircleShape,
                        color = if (chatInput.isNotBlank() && !isSendingChat) GreenPrimary else OutlineSoft,
                    ) {
                        IconButton(
                            enabled = chatInput.isNotBlank() && !isSendingChat,
                            onClick = {
                                val text = chatInput.trim()
                                chatInput = ""
                                onSendChat(text)
                            },
                        ) {
                            if (isSendingChat) {
                                CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = Color.White)
                            } else {
                                Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = stringResource(R.string.report_ask_ai_send), tint = Color.White)
                            }
                        }
                    }
                }
            }
        }

        if (report.shareInfo.active) {
            OutlinedButton(
                onClick = onRevokeShare,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(14.dp),
            ) {
                Icon(Icons.Rounded.LinkOff, contentDescription = null, modifier = Modifier.size(18.dp), tint = WarningAmber)
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.report_revoke_share), color = WarningAmber)
            }
        }

        // SECTION 4D: OPTIONAL EXPANDABLE TECHNICAL DETAILS
        PremiumSurfaceCard(
            modifier = Modifier.animateContentSize(),
            onClick = { expandTechnical = !expandTechnical },
        ) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Icon(Icons.Rounded.Science, contentDescription = null, tint = TextSecondary, modifier = Modifier.size(18.dp))
                        Text(stringResource(R.string.report_technical_details), style = MaterialTheme.typography.titleMedium, color = TextSecondary)
                    }
                    Icon(if (expandTechnical) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore, contentDescription = null, tint = TextSecondary)
                }
                if (expandTechnical) {
                    Text("Scan ID: ${report.id}", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    Text("Model: ${report.modelVersion}", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    Text("Review Status: ${report.reviewStatus}", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    report.confidence?.let {
                        Text("Raw Confidence: ${"%.4f".format(it)}", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                    }
                    Text("Timestamp: ${report.createdAt}", style = MaterialTheme.typography.labelMedium, color = TextSecondary)
                }
            }
        }
    }
}

@Composable
private fun BulletSection(title: String, items: List<String>) {
    if (items.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Text(title, style = MaterialTheme.typography.labelLarge, color = GreenPrimary)
        items.forEach { item ->
            Text("• $item", style = MaterialTheme.typography.bodyMedium, color = TextPrimary)
        }
    }
}

@Composable
private fun ChecklistGroup(
    title: String,
    prefix: String,
    items: List<String>,
    checkedMap: Map<String, Boolean>,
    onToggle: (String, Boolean) -> Unit,
) {
    if (items.isEmpty()) return
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(title, style = MaterialTheme.typography.labelLarge, color = TextPrimary)
        items.forEachIndexed { idx, label ->
            val key = "${prefix}_$idx"
            val checked = checkedMap[key] == true
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onToggle(key, !checked) }
                    .padding(vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Checkbox(
                    checked = checked,
                    onCheckedChange = { onToggle(key, it) },
                    colors = CheckboxDefaults.colors(checkedColor = GreenPrimary),
                )
                Text(label, style = MaterialTheme.typography.bodyMedium, color = TextPrimary, modifier = Modifier.weight(1f))
            }
        }
    }
}
