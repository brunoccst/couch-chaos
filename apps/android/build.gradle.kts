// Kotlin support is built into the Android Gradle plugin from version 9. The
// classpath entry raises its Kotlin version to the one our libraries are built with.
buildscript {
    dependencies {
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.21")
    }
}

plugins {
    id("com.android.application") version "9.5.3" apply false
}
