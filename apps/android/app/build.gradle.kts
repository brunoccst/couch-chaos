plugins {
    id("com.android.application")
}

android {
    namespace = "party.couchchaos.host"
    compileSdk = 37

    defaultConfig {
        applicationId = "party.couchchaos.host"
        minSdk = 29
        targetSdk = 36
        versionCode = providers.environmentVariable("BUILD_NUMBER").orNull?.toInt() ?: 1
        versionName = "0.1.$versionCode"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // The pages and the game script, built by `npm run build:android`.
    sourceSets {
        getByName("main") {
            assets.srcDir("../dist/assets")
        }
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
