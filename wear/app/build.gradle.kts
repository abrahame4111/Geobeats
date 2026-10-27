import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Public config only. Same variable names as frontend/.env so one set of values serves both apps.
// Looked up in wear/local.properties (git-ignored) first, then the environment.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

fun cfg(name: String, default: String = ""): String =
    localProps.getProperty(name) ?: System.getenv(name) ?: default

android {
    namespace = "live.geobeats.wear"
    compileSdk = 35

    defaultConfig {
        // Same id as the phone app so the Wearable Data Layer pairs the two.
        applicationId = "live.geobeats.app"
        minSdk = 30
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"

        buildConfigField("String", "MAPBOX_TOKEN", "\"${cfg("EXPO_PUBLIC_MAPBOX_TOKEN")}\"")
        buildConfigField(
            "String",
            "BACKEND_URL",
            "\"${cfg("EXPO_PUBLIC_BACKEND_URL", "https://geobeats-api.onrender.com")}\""
        )
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.05.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.0")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.0")

    // Phone <-> watch link (Wearable Data Layer)
    implementation("com.google.android.gms:play-services-wearable:19.0.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-play-services:1.10.2")

    // Same globe engine as the phone app's map page (Mapbox GL JS) - native Android SDK here.
    implementation("com.mapbox.maps:android-ndk27:11.33.0")

    // Avatar images for online people
    implementation("io.coil-kt:coil:2.7.0")
}
