package com.cropdoctor.ai.notifications

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat

enum class NotificationPermissionState {
    GRANTED,
    NOT_REQUESTED,
    DENIED,
}

object NotificationPermissionHelper {
    private const val PREFS_NAME = "cropdoctor_notification_prefs"
    private const val KEY_REQUESTED = "post_notifications_requested"

    fun resolveState(
        sdkInt: Int,
        isGranted: Boolean,
        wasRequestedBefore: Boolean,
    ): NotificationPermissionState = when {
        sdkInt < Build.VERSION_CODES.TIRAMISU -> NotificationPermissionState.GRANTED
        isGranted -> NotificationPermissionState.GRANTED
        wasRequestedBefore -> NotificationPermissionState.DENIED
        else -> NotificationPermissionState.NOT_REQUESTED
    }

    fun getState(context: Context): NotificationPermissionState {
        val granted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return resolveState(
            sdkInt = Build.VERSION.SDK_INT,
            isGranted = granted,
            wasRequestedBefore = prefs.getBoolean(KEY_REQUESTED, false),
        )
    }

    fun markRequested(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(KEY_REQUESTED, true)
            .apply()
    }
}
