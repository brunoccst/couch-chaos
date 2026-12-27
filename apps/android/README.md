# Android host

For now this is a test app that shows whether a tablet can host the game. It tries both JavaScript engines and serves a test page to phones on the same Wi-Fi.

## Install on a tablet

1. On the tablet, open the [releases page](https://github.com/brunoccst/couch-chaos/releases) and download the newest `couch-chaos-tablet-check.apk`.
2. Open the downloaded file. When Android asks, allow installs from your browser, then tap **Install**.

Each build is signed with a new test key, so remove the old test app before you install a newer one.

## Build

GitHub Actions builds the APK. To build it yourself you need JDK 17, the Android SDK and Gradle 9.9, then in PowerShell:

```powershell
gradle -p apps/android :app:assembleDebug
```

## Emulator test

Each pull request installs the APK on emulators with Android 10, 12, 14 and 15, then runs `emulator-check.mjs`: it reads the app's report and sends messages to the test page's live connection from outside the emulator. An emulator has its own processor and Android WebView, so it does not replace a test on a real tablet.
