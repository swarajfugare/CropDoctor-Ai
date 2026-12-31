package com.cropdoctor.ai.core.design

import android.provider.Settings
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

private val SkeletonBaseColor = Color(0xFFE5EAE6)

@Composable
fun rememberSkeletonAlpha(): Float {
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
    if (reduceMotion) return 0.7f

    val transition = rememberInfiniteTransition(label = "skeleton_pulse")
    val alpha by transition.animateFloat(
        initialValue = 0.45f,
        targetValue = 0.90f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 850),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "skeleton_alpha",
    )
    return alpha
}

@Composable
fun SkeletonBox(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 12.dp,
    alpha: Float = rememberSkeletonAlpha(),
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(cornerRadius))
            .background(SkeletonBaseColor.copy(alpha = alpha)),
    )
}

@Composable
fun SkeletonText(
    modifier: Modifier = Modifier,
    height: Dp = 14.dp,
    alpha: Float = rememberSkeletonAlpha(),
) {
    SkeletonBox(
        modifier = modifier.height(height),
        cornerRadius = 6.dp,
        alpha = alpha,
    )
}

@Composable
fun SkeletonCircle(
    size: Dp,
    modifier: Modifier = Modifier,
    alpha: Float = rememberSkeletonAlpha(),
) {
    Box(
        modifier = modifier
            .size(size)
            .clip(CircleShape)
            .background(SkeletonBaseColor.copy(alpha = alpha)),
    )
}

@Composable
fun SkeletonCard(
    modifier: Modifier = Modifier,
    content: @Composable (Float) -> Unit,
) {
    val alpha = rememberSkeletonAlpha()
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(20.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            content(alpha)
        }
    }
}

@Composable
fun SkeletonListItem(
    modifier: Modifier = Modifier,
    alpha: Float = rememberSkeletonAlpha(),
) {
    Card(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceWhite),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SkeletonCircle(size = 44.dp, alpha = alpha)
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                SkeletonText(modifier = Modifier.fillMaxWidth(0.6f), height = 16.dp, alpha = alpha)
                SkeletonText(modifier = Modifier.fillMaxWidth(0.85f), height = 12.dp, alpha = alpha)
            }
        }
    }
}

@Composable
fun DashboardSkeleton(modifier: Modifier = Modifier) {
    val alpha = rememberSkeletonAlpha()
    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .semantics { contentDescription = "Loading dashboard" },
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        item {
            SkeletonBox(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(176.dp),
                cornerRadius = 24.dp,
                alpha = alpha,
            )
        }
        item {
            SkeletonCard { a ->
                SkeletonText(modifier = Modifier.fillMaxWidth(0.45f), height = 16.dp, alpha = a)
                Spacer(modifier = Modifier.height(10.dp))
                SkeletonText(modifier = Modifier.fillMaxWidth(0.8f), height = 12.dp, alpha = a)
            }
        }
        items(3) {
            SkeletonListItem(alpha = alpha)
        }
    }
}

@Composable
fun FarmListSkeleton(
    itemCount: Int = 4,
    modifier: Modifier = Modifier,
) {
    val alpha = rememberSkeletonAlpha()
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(16.dp)
            .semantics { contentDescription = "Loading farms" },
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        repeat(itemCount) {
            SkeletonListItem(alpha = alpha)
        }
    }
}

@Composable
fun ScanReportSkeleton(
    itemCount: Int = 3,
    modifier: Modifier = Modifier,
) {
    val alpha = rememberSkeletonAlpha()
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 8.dp)
            .semantics { contentDescription = "Loading scan reports" },
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        repeat(itemCount) {
            SkeletonCard { a ->
                Row(verticalAlignment = Alignment.CenterVertically) {
                    SkeletonBox(modifier = Modifier.size(56.dp), cornerRadius = 12.dp, alpha = a)
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        SkeletonText(modifier = Modifier.fillMaxWidth(0.65f), height = 16.dp, alpha = a)
                        SkeletonText(modifier = Modifier.fillMaxWidth(0.45f), height = 12.dp, alpha = a)
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
                SkeletonBox(modifier = Modifier.fillMaxWidth(0.4f).height(22.dp), alpha = a)
            }
        }
    }
}

@Composable
fun ProfileSkeleton(modifier: Modifier = Modifier) {
    val alpha = rememberSkeletonAlpha()
    Column(
        modifier = modifier
            .fillMaxSize()
            .background(BackgroundSoft)
            .padding(16.dp)
            .semantics { contentDescription = "Loading profile" },
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        SkeletonCard { a ->
            Row(verticalAlignment = Alignment.CenterVertically) {
                SkeletonCircle(size = 56.dp, alpha = a)
                Spacer(modifier = Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SkeletonText(modifier = Modifier.fillMaxWidth(0.55f), height = 18.dp, alpha = a)
                    SkeletonText(modifier = Modifier.fillMaxWidth(0.75f), height = 13.dp, alpha = a)
                }
            }
        }
        SkeletonCard { a ->
            SkeletonText(modifier = Modifier.fillMaxWidth(0.4f), height = 16.dp, alpha = a)
            Spacer(modifier = Modifier.height(12.dp))
            SkeletonText(modifier = Modifier.fillMaxWidth(0.9f), height = 14.dp, alpha = a)
            Spacer(modifier = Modifier.height(8.dp))
            SkeletonText(modifier = Modifier.fillMaxWidth(0.7f), height = 14.dp, alpha = a)
        }
    }
}
