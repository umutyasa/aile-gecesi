plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.umutyasa.ailegecesi"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.umutyasa.ailegecesi"
        minSdk = 24
        targetSdk = 34
        val run = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionCode = run
        versionName = "1.0.$run"
    }
    signingConfigs {
        create("dev") {
            storeFile = file("dev.keystore")
            storePassword = "avmizgin"
            keyAlias = "dev"
            keyPassword = "avmizgin"
        }
    }
    buildTypes {
        debug { signingConfig = signingConfigs.getByName("dev") }
    }
    sourceSets["main"].assets.srcDirs("../web-dist")
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.11.0")
}
