# Android host

The tablet hosts the game and shows the shared screen. A small Kotlin app serves the same pages as the desktop app and runs the same game code, in Google's JavaScript engine or, where the tablet's WebView is too old for that, in QuickJS.

To install it and host a game, see [docs/android.md](../../docs/android.md).

## Build

GitHub Actions builds the APK. To build it yourself you need Node 22.18 or later, JDK 17, the Android SDK and Gradle 9.9. In PowerShell:

```powershell
npm ci
npm run build:android
gradle -p apps/android :app:assembleDebug
```

## Emulator tests

Each pull request installs the APK on emulators with Android 10, 12, 14 and 15 and runs `tests/android`: phones join from outside the emulator while the app runs, leaves the screen and closes. An emulator has its own processor, Wi-Fi and WebView, so it does not replace a test on a real tablet.

## If the engine stops

Google's JavaScript engine runs in a process of its own, which Android may end when memory is short. After each event the app keeps a copy of the game in memory, so it starts a new engine and carries on. Phones stay connected.
