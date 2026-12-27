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

Each build from `main` installs the APK on emulators with Android 10, 12, 14 and 15, and each pull request on 10 and 15. They run `tests/android`: phones join from outside the emulator while the app runs, leaves the screen and closes. An emulator has its own processor, Wi-Fi and WebView, so it does not replace a test on a real tablet.

The half-hour test, with eight phones connected, runs every night. To run it now, open the repository's **Actions** page, choose **Android** and press **Run workflow**, or in PowerShell:

```powershell
gh workflow run android.yml --repo brunoccst/couch-chaos
```

## If the engine stops

Google's JavaScript engine runs in a process of its own, which Android may end when memory is short. After each event the app keeps a copy of the game in memory, so it starts a new engine and carries on. Phones stay connected.

## Signing key

Without a key of its own, every build is signed with a new test key, and Android will not install it over an older one. A permanent key fixes that. Create it once, on your own computer, and keep the file and its password safe: without them, later builds can't update the installed app.

1. In PowerShell, install a JDK if `keytool` is missing, then open a new window:

   ```powershell
   winget install EclipseAdoptium.Temurin.17.JDK
   ```

2. Create the key. It asks for a password, which you choose:

   ```powershell
   keytool -genkeypair -storetype PKCS12 -keystore couchchaos.p12 -alias couchchaos -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=Couch Chaos"
   ```

3. Copy the file as text:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\couchchaos.p12")) | Set-Clipboard
   ```

4. In the repository's [Actions secrets](https://github.com/brunoccst/couch-chaos/settings/secrets/actions), add `ANDROID_KEYSTORE_BASE64` (paste) and `ANDROID_KEYSTORE_PASSWORD`.

The next build from `main` uses the key. Uninstall the app once before you install that build. Never commit the key file: the repository is public.
