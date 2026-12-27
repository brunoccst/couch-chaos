# Android host

The tablet hosts the game and shows the shared screen. A small Kotlin app serves the same pages as the desktop app and runs the same game code, in Google's JavaScript engine or, where the tablet's WebView is too old for that, in QuickJS.

## Install on a tablet

Use Android 10 or later, and update **Android System WebView** in the Play Store first.

1. On the tablet, open the [releases page](https://github.com/brunoccst/couch-chaos/releases) and download `couch-chaos.apk` from the newest Android build.
2. Open the downloaded file. When Android asks, allow installs from your browser, then tap **Install**.

Each build is signed with a new test key, so uninstall the old app before you install a newer one.

## Host a game

1. Connect the tablet to the Wi-Fi that the phones use. A guest network often blocks devices from reaching each other.
2. Open **Couch Chaos**. Players scan the QR code.
3. To stop, use the back button or gesture. The app asks first if players have joined.

## Build

GitHub Actions builds the APK. To build it yourself you need Node 22.18 or later, JDK 17, the Android SDK and Gradle 9.9. In PowerShell:

```powershell
npm ci
npm run build:android
gradle -p apps/android :app:assembleDebug
```

## Emulator tests

Each pull request installs the APK on emulators with Android 10, 12, 14 and 15 and runs `tests/android`: phones join from outside the emulator while the app runs, leaves the screen and closes. An emulator has its own processor, Wi-Fi and WebView, so it does not replace a test on a real tablet.
