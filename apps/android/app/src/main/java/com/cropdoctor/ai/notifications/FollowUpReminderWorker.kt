package com.cropdoctor.ai.notifications

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.cropdoctor.ai.R
import java.util.concurrent.TimeUnit

/**
 * WorkManager worker that posts local follow-up reminder notifications.
 * Uses unique work names keyed by followUpId to prevent duplicate reminders.
 */
class FollowUpReminderWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) return Result.success()
        }

        val followUpId = inputData.getString(KEY_FOLLOW_UP_ID) ?: return Result.success()
        val cropName = inputData.getString(KEY_CROP_NAME) ?: "Crop"
        val farmName = inputData.getString(KEY_FARM_NAME)
        val reminderDate = inputData.getString(KEY_REMINDER_DATE) ?: ""

        ensureChannel(applicationContext)

        val body = buildString {
            append(cropName)
            if (!farmName.isNullOrBlank()) append(" • $farmName")
            if (reminderDate.isNotBlank()) append(" ($reminderDate)")
        }

        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(com.cropdoctor.ai.R.drawable.ic_notification_logo)
            .setContentTitle(applicationContext.getString(R.string.followup_reminder_title))
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .build()

        val nm = applicationContext.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.notify(followUpId.hashCode(), notification)
        return Result.success()
    }

    companion object {
        const val CHANNEL_ID = "cropdoctor_followup_reminders"
        private const val KEY_FOLLOW_UP_ID = "follow_up_id"
        private const val KEY_CROP_NAME = "crop_name"
        private const val KEY_FARM_NAME = "farm_name"
        private const val KEY_REMINDER_DATE = "reminder_date"

        private fun workName(followUpId: String) = "followup_reminder_$followUpId"

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                val channel = NotificationChannel(
                    CHANNEL_ID,
                    context.getString(R.string.notification_channel_followups),
                    NotificationManager.IMPORTANCE_DEFAULT,
                )
                nm.createNotificationChannel(channel)
            }
        }

        fun schedule(
            context: Context,
            followUpId: String,
            cropName: String,
            farmName: String?,
            reminderDate: String,
            delayMillis: Long,
        ) {
            if (delayMillis <= 0L) return
            val data = Data.Builder()
                .putString(KEY_FOLLOW_UP_ID, followUpId)
                .putString(KEY_CROP_NAME, cropName)
                .putString(KEY_FARM_NAME, farmName ?: "")
                .putString(KEY_REMINDER_DATE, reminderDate)
                .build()
            val req = OneTimeWorkRequestBuilder<FollowUpReminderWorker>()
                .setInitialDelay(delayMillis, TimeUnit.MILLISECONDS)
                .setInputData(data)
                .build()
            WorkManager.getInstance(context)
                .enqueueUniqueWork(workName(followUpId), ExistingWorkPolicy.REPLACE, req)
        }

        fun cancel(context: Context, followUpId: String) {
            WorkManager.getInstance(context).cancelUniqueWork(workName(followUpId))
        }
    }
}
