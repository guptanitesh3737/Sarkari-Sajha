import java.util.Properties
import java.io.FileInputStream

plugins {
    id("com.android.application")
    id("com.google.gms.google-services")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Release signing key (git-ignored): android/key.properties + android/upload-keystore.jks.
val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(FileInputStream(keystorePropertiesFile))
}

android {
    namespace = "com.sarkarisajha.sarkari_sajha"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.sarkarisajha.sarkari_sajha"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        create("release") {
            keyAlias = keystoreProperties["keyAlias"] as String?
            keyPassword = keystoreProperties["keyPassword"] as String?
            storeFile = keystoreProperties["storeFile"]?.let { file(it as String) }
            storePassword = keystoreProperties["storePassword"] as String?
        }
    }

    // Compress the native libraries (libflutter.so, libapp.so: ~17 MB stored as-is by
    // default) so the APK downloaded from the website is about half the size. Android
    // unpacks them once at install; startup is unaffected.
    packaging {
        jniLibs {
            useLegacyPackaging = true
        }
    }

    buildTypes {
        release {
            // Use the real release key when key.properties exists; otherwise fall back to debug keys.
            signingConfig = if (keystorePropertiesFile.exists()) signingConfigs.getByName("release")
                else signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

// lucide_icons_flutter declares six variable-weight icon fonts (LucideVariable-w100…w600,
// ~3.3 MB in all) that Flutter cannot tree-shake. The app only uses `LucideIcons` (the
// "Lucide" family, which is tree-shaken), so drop the unused weights from the packaged
// assets. The engine only opens a font file when its family is used, so nothing looks for them.
// (androidResources.ignoreAssetsPattern does not reach flutter_assets, hence this step.)
tasks.matching { it.name.startsWith("copyFlutterAssets") }.configureEach {
    doLast {
        outputs.files.asFileTree.matching { include("**/LucideVariable-w*.ttf") }.forEach { it.delete() }
    }
}
