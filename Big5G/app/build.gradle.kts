plugins {
    id("com.android.application")
}

android {
    sourceSets {
        getByName("main") { resources.srcDirs("src/main/resources") }
    }

    namespace = "com.sstlnan.big5g"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.sstlnan.big5g"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    compileOnly("io.github.libxposed:api:102.0.0")
}
