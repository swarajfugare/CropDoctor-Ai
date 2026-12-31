package com.cropdoctor.ai.profile

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Translate
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalContext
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.BuildConfig
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.ErrorBanner
import com.cropdoctor.ai.core.design.ErrorRed
import com.cropdoctor.ai.core.design.GreenPrimary
import com.cropdoctor.ai.core.design.LeafTint
import com.cropdoctor.ai.core.design.OutlineSoft
import com.cropdoctor.ai.core.design.PremiumTopHeader
import com.cropdoctor.ai.core.design.ProfileSkeleton
import com.cropdoctor.ai.core.design.SuccessBanner
import com.cropdoctor.ai.core.design.SurfaceWhite
import com.cropdoctor.ai.domain.model.AppLanguage
import com.cropdoctor.ai.domain.model.FarmerProfile

@Composable
fun ProfileScreen(
    uiState: ProfileUiState,
    emailFallback: String?,
    selectedLanguage: AppLanguage,
    onLanguageSelected: (AppLanguage) -> Unit,
    onRefresh: () -> Unit,
    onSaveProfile: (String, String, String, String, String, () -> Unit) -> Unit,
    onLogout: () -> Unit,
) {
    var showEditDialog by remember { mutableStateOf(false) }
    var showLogoutDialog by remember { mutableStateOf(false) }

    if (uiState.isLoading && uiState.profile == null) {
        ProfileSkeleton()
        return
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item(key = "profile_header") {
            PremiumTopHeader(
                title = stringResource(R.string.profile_title),
                subtitle = uiState.profile?.email ?: emailFallback,
                trailing = {
                    androidx.compose.material3.Surface(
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

        if (uiState.errorMessage != null) {
            item { ErrorBanner(uiState.errorMessage, onRetry = onRefresh) }
        }
        if (uiState.successMessage != null) {
            item { SuccessBanner(uiState.successMessage) }
        }

        // Profile summary card
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                border = BorderStroke(1.dp, OutlineSoft),
            ) {
                Column(modifier = Modifier.padding(20.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(
                            modifier = Modifier
                                .size(60.dp)
                                .clip(CircleShape)
                                .background(LeafTint),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(Icons.Rounded.Person, contentDescription = null, tint = GreenPrimary, modifier = Modifier.size(32.dp))
                        }
                        Spacer(modifier = Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                uiState.profile?.fullName ?: stringResource(R.string.farmer_default_name),
                                style = MaterialTheme.typography.titleLarge,
                            )
                            Text(
                                uiState.profile?.email ?: emailFallback ?: "—",
                                style = MaterialTheme.typography.bodyMedium,
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                    ProfileRow(stringResource(R.string.mobile_number), uiState.profile?.phone ?: "—")
                    ProfileRow(stringResource(R.string.district), uiState.profile?.district ?: "—")
                    ProfileRow(stringResource(R.string.state), uiState.profile?.state ?: "—")
                    ProfileRow(
                        stringResource(R.string.language_setting),
                        AppLanguage.fromCode(uiState.profile?.preferredLanguage ?: selectedLanguage.code).name,
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    val needsCompletion = uiState.profile == null ||
                        uiState.profile.phone.isNullOrBlank() ||
                        uiState.profile.district.isNullOrBlank() ||
                        uiState.profile.state.isNullOrBlank()
                    Button(
                        onClick = { showEditDialog = true },
                        enabled = !uiState.isSaving,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(14.dp),
                    ) {
                        Icon(Icons.Rounded.Edit, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            if (needsCompletion) {
                                stringResource(R.string.complete_profile_cta)
                            } else {
                                stringResource(R.string.edit_profile)
                            },
                        )
                    }
                }
            }
        }

        // Language Settings
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                border = BorderStroke(1.dp, OutlineSoft),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.cropdoctor_logo_primary),
                            contentDescription = stringResource(R.string.app_name),
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.height(52.dp),
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Translate, contentDescription = null, tint = GreenPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(stringResource(R.string.language_setting), style = MaterialTheme.typography.titleMedium)
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FilterChip(
                            selected = selectedLanguage == AppLanguage.ENGLISH,
                            onClick = { onLanguageSelected(AppLanguage.ENGLISH) },
                            label = { Text("English") },
                        )
                        FilterChip(
                            selected = selectedLanguage == AppLanguage.HINDI,
                            onClick = { onLanguageSelected(AppLanguage.HINDI) },
                            label = { Text("हिन्दी") },
                        )
                        FilterChip(
                            selected = selectedLanguage == AppLanguage.MARATHI,
                            onClick = { onLanguageSelected(AppLanguage.MARATHI) },
                            label = { Text("मराठी") },
                        )
                    }
                }
            }
        }

        // Account & Security info
        item {
            Card(
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(20.dp),
                colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
                border = BorderStroke(1.dp, OutlineSoft),
            ) {
                Column(modifier = Modifier.padding(18.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.cropdoctor_logo_primary),
                            contentDescription = stringResource(R.string.app_name),
                            contentScale = ContentScale.Fit,
                            modifier = Modifier.height(52.dp),
                        )
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Rounded.Security, contentDescription = null, tint = GreenPrimary)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(stringResource(R.string.account_privacy_title), style = MaterialTheme.typography.titleMedium)
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(stringResource(R.string.account_privacy_desc), style = MaterialTheme.typography.bodyMedium)
                    Spacer(modifier = Modifier.height(6.dp))
                    ProfileRow(stringResource(R.string.app_version_label), BuildConfig.VERSION_NAME)
                    Spacer(modifier = Modifier.height(10.dp))
                    val ctx = LocalContext.current
                    @OptIn(ExperimentalLayoutApi::class)
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        TextButton(onClick = {
                            val lang = selectedLanguage.code
                            ctx.startActivity(
                                Intent(Intent.ACTION_VIEW, Uri.parse("https://farmer.refixer.in/$lang/privacy")),
                            )
                        }) {
                            Text(stringResource(R.string.privacy_policy_link))
                        }
                        TextButton(onClick = {
                            val lang = selectedLanguage.code
                            ctx.startActivity(
                                Intent(Intent.ACTION_VIEW, Uri.parse("https://farmer.refixer.in/$lang/contact")),
                            )
                        }) {
                            Text(stringResource(R.string.request_account_deletion), color = ErrorRed)
                        }
                    }
                }
            }
        }

        // Logout button
        item {
            OutlinedButton(
                onClick = { showLogoutDialog = true },
                modifier = Modifier.fillMaxWidth().height(50.dp),
                shape = RoundedCornerShape(14.dp),
            ) {
                Icon(Icons.AutoMirrored.Rounded.Logout, contentDescription = null, tint = ErrorRed)
                Spacer(modifier = Modifier.width(8.dp))
                Text(stringResource(R.string.logout), color = ErrorRed)
            }
        }
    }

    if (showEditDialog) {
        val editableProfile = uiState.profile ?: FarmerProfile(
            id = "",
            fullName = "",
            email = emailFallback,
            phone = null,
            preferredLanguage = selectedLanguage.code,
            role = "farmer",
            district = null,
            state = null,
            isActive = true,
        )
        EditProfileDialog(
            profile = editableProfile,
            isSaving = uiState.isSaving,
            onDismiss = { showEditDialog = false },
            onSave = { name, phone, lang, district, state ->
                onSaveProfile(name, phone, lang, district, state) {
                    showEditDialog = false
                }
            },
        )
    }

    if (showLogoutDialog) {
        AlertDialog(
            onDismissRequest = { showLogoutDialog = false },
            title = { Text(stringResource(R.string.logout_confirm_title)) },
            text = { Text(stringResource(R.string.logout_confirm_message)) },
            confirmButton = {
                Button(
                    onClick = {
                        showLogoutDialog = false
                        onLogout()
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = ErrorRed),
                ) {
                    Text(stringResource(R.string.logout), color = Color.White)
                }
            },
            dismissButton = {
                OutlinedButton(onClick = { showLogoutDialog = false }) {
                    Text(stringResource(R.string.cancel))
                }
            },
        )
    }
}

@Composable
private fun ProfileRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 5.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(label, style = MaterialTheme.typography.bodyMedium)
        Text(value, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun EditProfileDialog(
    profile: FarmerProfile,
    isSaving: Boolean,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String, String) -> Unit,
) {
    var fullName by rememberSaveable { mutableStateOf(profile.fullName) }
    var phone by rememberSaveable { mutableStateOf(profile.phone ?: "") }
    var district by rememberSaveable { mutableStateOf(profile.district ?: "") }
    var state by rememberSaveable { mutableStateOf(profile.state ?: "") }
    var lang by rememberSaveable { mutableStateOf(profile.preferredLanguage) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.edit_profile)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(fullName, { fullName = it }, label = { Text(stringResource(R.string.full_name)) }, singleLine = true)
                OutlinedTextField(phone, { phone = it }, label = { Text(stringResource(R.string.mobile_number)) }, singleLine = true)
                OutlinedTextField(district, { district = it }, label = { Text(stringResource(R.string.district)) }, singleLine = true)
                OutlinedTextField(state, { state = it }, label = { Text(stringResource(R.string.state)) }, singleLine = true)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("en" to "EN", "hi" to "HI", "mr" to "MR").forEach { (code, label) ->
                        FilterChip(selected = lang == code, onClick = { lang = code }, label = { Text(label) })
                    }
                }
            }
        },
        confirmButton = {
            Button(enabled = !isSaving, onClick = { onSave(fullName, phone, lang, district, state) }) {
                Text(stringResource(R.string.save))
            }
        },
        dismissButton = {
            OutlinedButton(onClick = onDismiss) { Text(stringResource(R.string.cancel)) }
        },
    )
}
