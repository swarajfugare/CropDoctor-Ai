package com.cropdoctor.ai

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.appcompat.app.AppCompatActivity
import com.cropdoctor.ai.core.design.CropDoctorTheme
import com.cropdoctor.ai.navigation.CropDoctorNavRoot

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val container = (application as CropDoctorApp).container
        setContent {
            CropDoctorTheme {
                CropDoctorNavRoot(container = container)
            }
        }
    }
}
