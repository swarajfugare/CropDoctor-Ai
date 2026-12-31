package com.cropdoctor.ai.core.design

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

val GreenPrimary = Color(0xFF14532D)
val GreenPrimaryContainer = Color(0xFFD1FAE5)
val GreenSecondary = Color(0xFF16A34A)
val GreenAccent = Color(0xFF84CC16)
val LeafTint = Color(0xFFEAF5EC)
val EarthWarm = Color(0xFF6D4C41)
val SurfaceWhite = Color(0xFFFFFFFF)
val BackgroundSoft = Color(0xFFF7FAF7)
val OutlineSoft = Color(0xFFDCE7DE)
val TextPrimary = Color(0xFF111827)
val TextSecondary = Color(0xFF4B5563)
val WarningAmber = Color(0xFFD97706)
val ErrorRed = Color(0xFFDC2626)

private val CropDoctorColorScheme = lightColorScheme(
    primary = GreenPrimary,
    onPrimary = Color.White,
    primaryContainer = GreenPrimaryContainer,
    onPrimaryContainer = Color(0xFF0A2E0D),
    secondary = GreenSecondary,
    onSecondary = Color.White,
    secondaryContainer = LeafTint,
    onSecondaryContainer = GreenPrimary,
    tertiary = EarthWarm,
    onTertiary = Color.White,
    background = BackgroundSoft,
    onBackground = TextPrimary,
    surface = SurfaceWhite,
    onSurface = TextPrimary,
    surfaceVariant = LeafTint,
    onSurfaceVariant = TextSecondary,
    outline = OutlineSoft,
    error = ErrorRed,
    onError = Color.White,
)

private val CropDoctorTypography = Typography(
    headlineLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp,
        color = TextPrimary,
    ),
    headlineMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 22.sp,
        lineHeight = 28.sp,
        color = TextPrimary,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        color = TextPrimary,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = TextPrimary,
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        color = TextPrimary,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = TextSecondary,
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 18.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp,
    ),
)

@Composable
fun CropDoctorTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = CropDoctorColorScheme,
        typography = CropDoctorTypography,
        content = content,
    )
}
