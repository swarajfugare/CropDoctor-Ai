package com.cropdoctor.ai.placeholder

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Assessment
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.cropdoctor.ai.R
import com.cropdoctor.ai.core.design.BackgroundSoft
import com.cropdoctor.ai.core.design.EmptyStateCard

@Composable
fun ScanComingSoonScreen() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        EmptyStateCard(
            icon = Icons.Rounded.CameraAlt,
            title = stringResource(R.string.scan_coming_soon_title),
            subtitle = stringResource(R.string.scan_coming_soon_body),
        )
    }
}

@Composable
fun ReportsComingSoonScreen() {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        EmptyStateCard(
            icon = Icons.Rounded.Assessment,
            title = stringResource(R.string.reports_coming_soon_title),
            subtitle = stringResource(R.string.reports_coming_soon_body),
        )
    }
}
