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
        versionCode = 29
        versionName = "build 29"

        // The Pixel Watch 2 is 32-bit ARM only; leaving out the other CPU types makes the APK ~4x smaller,
        // which matters because it is installed over Wi-Fi.
        ndk { abiFilters += listOf("armeabi-v7a") }

        buildConfigField("String", "MAPBOX_TOKEN", "\"${cfg("MAPBOX_TOKEN")}\"")
        buildConfigField(
            "String",
            "BACKEND_URL",
            "\"${cfg("BACKEND_URL", "https://geobeats-api-0zag.onrender.com")}\""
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

    // Keep the watch APK small, since it is installed over Wi-Fi: R8 shrinks the code (the Mapbox and Play
    // services libraries are most of it) and native libraries are stored compressed inside the APK.
    // Install the release build on the watch; it is signed with the debug key, for testing.
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    packaging {
        jniLibs { useLegacyPackaging = true }
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.05.01"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.animation:animation")
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.wear:wear:1.3.0") // AmbientLifecycleObserver
    implementation("androidx.wear:wear-phone-interactions:1.1.0") // RemoteAuthClient (sign in via phone browser)
    implementation("com.google.android.gms:play-services-location:21.3.0")
    implementation("com.squareup.okhttp3:okhttp:4.12.0") // WebSocket to the backend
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
