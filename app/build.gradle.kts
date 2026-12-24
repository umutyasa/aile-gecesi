plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.umutyasa.ailegecesi"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.umutyasa.ailegecesi"
        minSdk = 24
        targetSdk = 36
        // Eski anahtarla imzalı sürümler 1-17 arasıydı; yeni anahtarlılar 100'den başlar
        val sira = (System.getenv("GITHUB_RUN_NUMBER") ?: "0").toInt()
        versionCode = 100 + sira
        versionName = "2.0.$sira"
    }
    signingConfigs {
        // Anahtar depoda durmaz; derleme sırasında araclar/anahtar.sh hazırlar
        create("yayin") {
            System.getenv("ANAHTAR_DOSYA")?.let {
                storeFile = file(it)
                storePassword = System.getenv("ANAHTAR_PAROLA")
                keyAlias = "ailegecesi"
                keyPassword = System.getenv("ANAHTAR_PAROLA")
            }
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("yayin")
        }
    }
    sourceSets["main"].assets.srcDirs("../web-dist")
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    lint {
        abortOnError = true
        checkReleaseBuilds = true
        textReport = true
        // Uygulama yalnız Türkçe; GitHub'dan kurulduğu için güncelleme izni gerekir (Play sürümünde kalkacak)
        disable += setOf("HardcodedText", "SetTextI18n", "RequestInstallPackagesPolicy")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.webkit:webkit:1.14.0")
}
