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
