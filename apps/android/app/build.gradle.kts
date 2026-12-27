plugins {
    id("com.android.application")
}

android {
    namespace = "party.couchchaos.host"
    compileSdk = 37

    defaultConfig {
        // The ".check" suffix keeps this test app apart from the real host app.
        applicationId = "party.couchchaos.host.check"
        minSdk = 29
        targetSdk = 36
        versionCode = providers.environmentVariable("BUILD_NUMBER").orNull?.toInt() ?: 1
        versionName = "check-$versionCode"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    packaging {
        resources.excludes += setOf("META-INF/INDEX.LIST", "META-INF/*.kotlin_module")
    }
}

dependencies {
    implementation("androidx.javascriptengine:javascriptengine:1.1.1")
    implementation("io.github.dokar3:quickjs-kt:1.1.4")
    implementation("io.ktor:ktor-server-cio:3.6.3")
    implementation("io.ktor:ktor-server-websockets:3.6.3")
}
