package com.cropdoctor.ai.notifications

import com.cropdoctor.ai.BuildConfig
import com.cropdoctor.ai.CropDoctorApp
import com.cropdoctor.ai.domain.model.DeviceTokenRequest
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class CropDoctorMessagingService : FirebaseMessagingService() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        val container = (application as? CropDoctorApp)?.container ?: return
        val session = container.sessionPreferences.getSession() ?: return
        if (session.accessToken.isBlank()) return
        val lang = container.languageManager.getSelectedLanguage().code
        serviceScope.launch {
            runCatching {
                container.cropDoctorApi.registerDeviceToken(
                    DeviceTokenRequest(
                        deviceToken = token,
                        platform = "android",
                        appVersion = BuildConfig.VERSION_NAME,
                        language = if (lang in setOf("mr", "hi", "en")) lang else "mr",
                    ),
                )
            }
        }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        super.onMessageReceived(message)
        val title = message.notification?.title
            ?: message.data["title"]
            ?: "CropDoctor AI"
        val body = message.notification?.body
            ?: message.data["body"]
            ?: return
        val category = message.data["category"] ?: CropDoctorNotificationHelper.CHANNEL_ADVISORIES
        val deepLink = message.data["deep_link"] ?: "/dashboard"

        CropDoctorNotificationHelper.showNotification(
            context = applicationContext,
            title = title,
            body = body,
            category = category,
            deepLink = deepLink,
        )
    }
}
