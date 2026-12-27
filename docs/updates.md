# Updates

New games, game fixes and changes to the lobby, the phone pages and the scoreboard arrive inside the installed app. Only changes to the app itself need a new installation.

## What the app does

When it starts and nobody has joined, the app looks for newer packages, at most once a day. It downloads them, checks them and carries on with them. Once someone has joined, it asks for nothing until the next start. Without internet, everything works as before.

This is the only time the app reaches outside the local network. It asks this project's releases on GitHub and nowhere else, and it sends no names, answers or details about the device. GitHub sees the device's internet address, as with any download.

A package that is altered, incomplete, older than what is there, or made for a newer app is refused. If a new package does not start, the app goes back to the one before, and then to the one it was installed with.

Downloads are kept in the app's own folder. Uninstalling the app on Android removes them. On a desktop they are in the `packages` folder next to `prompts.json`.

## In the lobby

**Games** lists the installed games. Published games that are not installed have a **Download** button, and downloaded games can be removed. Bad Answers Only comes with the app and stays. The same section has **Check for updates** and a switch for checking automatically. Downloading works while nobody has joined.

## Publishing

Each build from `main` that passes the emulator tests publishes its packages to the [`updates` release](https://github.com/brunoccst/couch-chaos/releases/tag/updates). `updates.json` lists them with their sizes and SHA-256 fingerprints, signed with the same permanent key as the Android app (`apps/android/README.md`). The public half is `apps/update-key.pem`.
