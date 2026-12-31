package com.cropdoctor.ai.notifications

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.cropdoctor.ai.MainActivity
import com.cropdoctor.ai.R

object CropDoctorNotificationHelper {
    const val CHANNEL_ADVISORIES = "advisories"
    const val CHANNEL_SCAN_UPDATES = "scan_updates"
    const val CHANNEL_WEATHER_ALERTS = "weather_alerts"
    const val CHANNEL_ANNOUNCEMENTS = "announcements"
    const val EXTRA_DEEP_LINK_ROUTE = "deep_link_route"

    fun ensureChannels(context: Context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        val channels = listOf(
            NotificationChannel(
                CHANNEL_ADVISORIES,
                "Crop Advisories",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply { description = "Regional agricultural advisories and crop care alerts" },
            NotificationChannel(
                CHANNEL_SCAN_UPDATES,
                "AI Scan Updates",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply { description = "Leaf diagnosis results and follow-up reminders" },
            NotificationChannel(
                CHANNEL_WEATHER_ALERTS,
                "Weather Alerts",
                NotificationManager.IMPORTANCE_HIGH,
            ).apply { description = "Severe weather and spraying condition warnings" },
            NotificationChannel(
                CHANNEL_ANNOUNCEMENTS,
                "Announcements",
                NotificationManager.IMPORTANCE_DEFAULT,
            ).apply { description = "CropDoctor AI platform updates and announcements" },
        )
        manager.createNotificationChannels(channels)
    }

    fun showNotification(
        context: Context,
        title: String,
        body: String,
        category: String = CHANNEL_ADVISORIES,
        deepLink: String = "/dashboard",
    ) {
        ensureChannels(context)
        val channelId = when (category) {
            CHANNEL_SCAN_UPDATES -> CHANNEL_SCAN_UPDATES
            CHANNEL_WEATHER_ALERTS -> CHANNEL_WEATHER_ALERTS
            CHANNEL_ANNOUNCEMENTS -> CHANNEL_ANNOUNCEMENTS
            else -> CHANNEL_ADVISORIES
        }
        val intent = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra(EXTRA_DEEP_LINK_ROUTE, deepLink)
        }
        val pendingIntent = PendingIntent.getActivity(
            context,
            (System.currentTimeMillis() % Int.MAX_VALUE).toInt(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(R.drawable.ic_notification_logo)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .build()

        try {
            NotificationManagerCompat.from(context)
                .notify((System.currentTimeMillis() % Int.MAX_VALUE).toInt(), notification)
        } catch (_: SecurityException) {
            // POST_NOTIFICATIONS permission not granted on Android 13+
        }
    }
}
