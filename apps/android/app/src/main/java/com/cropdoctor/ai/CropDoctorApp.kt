package com.cropdoctor.ai

import android.app.Application
import com.cropdoctor.ai.core.di.AppContainer
import com.cropdoctor.ai.notifications.CropDoctorNotificationHelper

class CropDoctorApp : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
        container.languageManager.applySavedLocale()
        CropDoctorNotificationHelper.ensureChannels(this)
    }
}
