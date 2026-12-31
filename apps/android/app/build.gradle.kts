import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import java.net.URI
import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.ksp)
}

if (file("google-services.json").exists()) {
    apply(plugin = "com.google.gms.google-services")
}

val localProps = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.isFile) {
        file.inputStream().use { load(it) }
    }
}

val keyProps = Properties().apply {
    val file = rootProject.file("key.properties")
    if (file.isFile) {
        file.inputStream().use { load(it) }
    }
}

fun propOrEmpty(key: String, default: String = ""): String =
    (System.getenv(key) ?: localProps.getProperty(key) ?: default).trim()

fun signingProp(key: String): String =
    (System.getenv(key) ?: keyProps.getProperty(key) ?: "").trim()

val releaseStoreFilePath = signingProp("RELEASE_STORE_FILE")
val releaseStorePassword = signingProp("RELEASE_STORE_PASSWORD")
val releaseKeyAlias = signingProp("RELEASE_KEY_ALIAS")
val releaseKeyPassword = signingProp("RELEASE_KEY_PASSWORD")
val hasReleaseSigning = releaseStoreFilePath.isNotBlank() &&
    releaseStorePassword.isNotBlank() &&
    releaseKeyAlias.isNotBlank() &&
    releaseKeyPassword.isNotBlank() &&
    file(releaseStoreFilePath).isFile

android {
    namespace = "com.cropdoctor.ai"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.cropdoctor.ai"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.9.0-rc1"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        vectorDrawables {
            useSupportLibrary = true
        }

        // Public client configuration ONLY. NEVER add SUPABASE_SERVICE_ROLE_KEY here.
        buildConfigField("String", "API_BASE_URL", "\"${propOrEmpty("API_BASE_URL", "http://10.0.2.2:8000/api/v1")}\"")
        buildConfigField("String", "SUPABASE_URL", "\"${propOrEmpty("SUPABASE_URL")}\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"${propOrEmpty("SUPABASE_ANON_KEY")}\"")
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(releaseStoreFilePath)
                storePassword = releaseStorePassword
                keyAlias = releaseKeyAlias
                keyPassword = releaseKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    ksp {
        arg("room.schemaLocation", "$projectDir/schemas")
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)
    implementation(libs.androidx.navigation.compose)

    implementation(libs.retrofit)
    implementation(libs.retrofit.converter.gson)
    implementation(libs.okhttp)
    implementation(libs.okhttp.logging)
    implementation(libs.gson)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.kotlinx.coroutines.android)

    implementation(libs.androidx.camera.core)
    implementation(libs.androidx.camera.camera2)
    implementation(libs.androidx.camera.lifecycle)
    implementation(libs.androidx.camera.view)
    implementation(libs.coil.compose)
    implementation(libs.firebase.messaging.ktx)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)

    debugImplementation(libs.androidx.ui.tooling)
}

// Phase 7.1 / 7.3: Fail release builds if API_BASE_URL is missing, non-HTTPS, or local/emulator.
tasks.register("validateReleaseApiBaseUrl") {
    doLast {
        val rawUrl = (System.getenv("API_BASE_URL") ?: localProps.getProperty("API_BASE_URL") ?: "").trim()
        if (rawUrl.isBlank()) {
            throw GradleException(
                "Release build requires an explicit HTTPS API_BASE_URL in local.properties or environment.",
            )
        }
        val parsed = runCatching { URI(rawUrl) }.getOrNull()
            ?: throw GradleException("Invalid API_BASE_URL for release build.")
        if (!parsed.scheme.equals("https", ignoreCase = true)) {
            throw GradleException("Release API_BASE_URL must use HTTPS (found '${parsed.scheme}').")
        }
        val host = parsed.host?.lowercase()?.trim().orEmpty()
        val forbidden = setOf("localhost", "127.0.0.1", "10.0.2.2", "0.0.0.0", "::1")
        if (host.isBlank() || host in forbidden || host.endsWith(".local")) {
            throw GradleException("Release API_BASE_URL must not target local/emulator host '$host'.")
        }
    }
}

tasks.register("validateReleaseSigning") {
    doLast {
        val missing = buildList {
            if (releaseStoreFilePath.isBlank()) add("RELEASE_STORE_FILE")
            if (releaseStorePassword.isBlank()) add("RELEASE_STORE_PASSWORD")
            if (releaseKeyAlias.isBlank()) add("RELEASE_KEY_ALIAS")
            if (releaseKeyPassword.isBlank()) add("RELEASE_KEY_PASSWORD")
        }
        if (missing.isNotEmpty()) {
            throw GradleException(
                "Release signing credentials missing: ${missing.joinToString(", ")}. " +
                    "Configure them via environment variables or apps/android/key.properties.",
            )
        }
        if (!file(releaseStoreFilePath).isFile) {
            throw GradleException(
                "Release keystore file not found at configured RELEASE_STORE_FILE path.",
            )
        }
    }
}

tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    dependsOn("validateReleaseApiBaseUrl")
    dependsOn("validateReleaseSigning")
}
