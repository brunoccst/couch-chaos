# Host on an Android tablet

So far this has been tested only on Android emulators (Android 10, 12, 14 and 15), not yet on a real tablet.

## What you need

- A tablet with Android 10 or later.
- An up-to-date **Android System WebView** (update it in the Play Store).
- The tablet and the phones on the same Wi-Fi. A guest network often blocks devices from reaching each other.

## Install

1. On the tablet, open the [releases page](https://github.com/brunoccst/couch-chaos/releases) and download `couch-chaos.apk` from the newest **Android test build**.
2. Open the downloaded file. When Android asks, allow installs from your browser, then tap **Install**. If Play Protect warns about an unknown developer, choose to install anyway.

Each build is signed with a new test key, so uninstall the old app before you install a newer one.

The app asks for no permissions while you use it.

## Host a game

1. Open **Couch Chaos**. It keeps the screen on.
2. Players scan the QR code with their phones and enter their names.
3. To stop, use the back button or gesture. The app asks first if players have joined. Swiping the app away from the recent apps also ends the game.

## If the game stops while the tablet does something else

Some makers close background apps to save battery. On a Samsung tablet, open **Settings > Apps > Couch Chaos > Battery** and choose **Unrestricted**. Keeping the game in front and the tablet plugged in also helps.

## If phones cannot connect

- Check that the phone is on the same Wi-Fi and has no VPN switched on.
- If the screen offers several network addresses, choose another one.
