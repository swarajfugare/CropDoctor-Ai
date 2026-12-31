package com.cropdoctor.ai

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.cropdoctor.ai.core.design.CropDoctorTheme
import com.cropdoctor.ai.domain.model.DeviceTokenRequest
import com.cropdoctor.ai.navigation.CropDoctorNavRoot
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {
    private val requestNotificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ -> }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        requestNotificationsIfNeeded()
        val container = (application as CropDoctorApp).container
        registerFcmTokenIfLoggedIn(container)
        setContent {
            CropDoctorTheme {
                CropDoctorNavRoot(container = container)
            }
        }
    }

    private fun registerFcmTokenIfLoggedIn(container: com.cropdoctor.ai.core.di.AppContainer) {
        val session = container.sessionPreferences.getSession() ?: return
        if (session.accessToken.isBlank()) return
        runCatching {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
                if (token.isNullOrBlank()) return@addOnSuccessListener
                val lang = container.languageManager.getSelectedLanguage().code
                lifecycleScope.launch(Dispatchers.IO) {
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
        }
    }

    private fun requestNotificationsIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS,
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                requestNotificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }
}
