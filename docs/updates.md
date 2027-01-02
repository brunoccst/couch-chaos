# Updates

New games, game fixes and changes to the lobby, the phone pages and the scoreboard arrive inside the installed app. Changes to the app itself are offered in the lobby and installed from there.

## What the app does

When it starts and nobody has joined, the app looks for newer packages, at most once a day. It downloads them, checks them and carries on with them. Once someone has joined, it asks for nothing until the next start. Without internet, the games that are installed work as before.

This is the only time the app reaches outside the local network. It asks this project's releases on GitHub and nowhere else, and it sends no names, answers or details about the device. GitHub sees the device's internet address, as with any download.

A package that is altered, incomplete, older than what is there, or made for a newer app is refused. If a new package does not start, the app goes back to the one before, and then to the one it was installed with.

Downloads are kept in the app's own folder. Uninstalling the app on Android removes them. On a desktop they are in the `packages` folder next to `prompts.json`.

## Where a game comes from

`tools/build-packages/games.ts` says for each game how it ships. The apps carry no games, so a new install needs internet once before anything can be played. `download` games are published: they appear in the lobby's list with a **Download** button. `later` games are still being made and reach nobody; the tests build and play them.

## In the lobby

The button beside **Selected game** names the chosen game. Its card has two groups. **Downloaded** lists the installed games and how each is played. **Available to download** holds the published games that are not installed, grayed out, with their icon, how they are played and a **Download** button, which alone downloads them. **Download all** stands in the card's header when at least one is missing. If one of them fails, the others go on, and the header says how many failed. Every installed game can be removed, and stays removed. **Remove all**, beside the **Downloaded** heading, takes every downloaded game away at once. It asks first, and **Keep** appears where the press was, so that a double tap keeps the games. With no game installed, the lobby shows no join code and nothing can be started.

While anything downloads, the same place in the header holds a progress bar and **Cancel** instead. It stays there while the list scrolls. **Cancel** stops at once: games already finished stay and can be played, and the one being fetched starts from the beginning next time. An app that is too old for this shows only "Downloading…" until it is updated.

A removal shows **Removing…** and a filling bar in the header. The window stays open where it was: the app loads its screen again only when an update brings new pages.

<img src="demos/two-groups.webp" width="800" alt="Downloaded games above, games available to download below">
<img src="demos/removing.webp" width="800" alt="A game being removed, with a bar in the header">
<img src="demos/download-all-one.webp" width="800" alt="One game removed, and Download all in the header for it">
<img src="demos/remove-all.webp" width="800" alt="Remove all asking first, with Keep at the right">

<img src="demos/download-bar.webp" width="800" alt="Download all in progress: the third of seven games, with a bar and Cancel in the header">

Apps from before this carried Bad Answers Only, Suspiciously True and That's Not a Horse. A host who updates from one gets those three downloaded again by itself, and the app keeps trying at each start until they are there. The same card has **Check for game updates**. Downloading works while nobody has joined.

**Settings** has **Check for app updates**, which looks only for a newer app, and the switch for checking automatically once a day.

<img src="demos/grayed-games.webp" width="800" alt="Games that are not downloaded yet, grayed out, with their steps and a Download button">

The icon and steps of a game that is not installed come from `web/catalogue.json`, which the build writes from each published game's own files (`tools/build-packages/catalogue.ts`). It travels in the shared package that every app updates by itself, so a new game has them once that package has been updated. Until then its card has its name and button.

<a href="https://brunoccst.github.io/couch-chaos/#downloads"><img src="demos/downloads.webp" width="800" alt="A new install downloads one game, starts on all the others, cancels, downloads them, removes one, removes all, downloads them again and chooses one"></a>

▶ **[Watch it with sound](https://brunoccst.github.io/couch-chaos/#downloads)** (74 seconds, 1.7 MB)

## Downloading the app for the first time

Every build from main that passes its tests is a release, marked Latest (`tools/release/publish.sh`). Its files carry the version in their names, and four of them are uploaded a second time under a name that never changes, so that the [download buttons](../README.md#download) keep working:

| Fixed name                     | Copy of                                      |
| ------------------------------ | -------------------------------------------- |
| `CouchChaos-android.apk`       | `CouchChaos-<version>-android.apk`           |
| `CouchChaos-windows-setup.exe` | `CouchChaos-Setup-<version>.exe`             |
| `CouchChaos-linux.AppImage`    | `CouchChaos-<version>-linux-x64.AppImage`    |
| `CouchChaos-mac.dmg`           | `CouchChaos-<version>-mac-apple-silicon.dmg` |

The Mac build runs on runners that can take hours to come. A release made without it takes the Mac file of the newest earlier release that has one, uploads it as `CouchChaos-mac.dmg` only and says so in its notes. If no release has one, the release is published without it.

<a href="../README.md#download"><img src="demos/download-buttons.webp" width="800" alt="The Download section of the README, with buttons for Android, Windows, Linux and macOS"></a>

Installed apps do not use these files. They update from the release tagged `updates`, as described below, which must never be deleted.

## The app itself

A newer version of the app is announced by a dot on the lobby's **Settings** button, and offered inside it. It is never installed without a tap, and only while nobody has joined.

| Host                                  | What happens                                                                                                                                                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Android                               | **Update the app** downloads it and opens Android's installer. The first time, Android asks you to allow Couch Chaos to install apps. Android 12 and later may skip the question after that. The app closes, and you open it again. |
| Windows, installed version            | **Update the app** downloads the installer, runs it and starts the new version.                                                                                                                                                     |
| Linux and Steam Deck, AppImage        | **Update the app** replaces the AppImage file and restarts it.                                                                                                                                                                      |
| Windows portable, Linux tar.gz, macOS | **Settings** says that there is a new version. Download it from the releases page and replace your copy.                                                                                                                            |

Play Protect may warn about an unknown developer, and Samsung's Auto Blocker stops installs from outside the stores until you turn it off.

Each build from `main` that passes its checks also appears as the latest release on the repository's front page (`tools/release/publish.sh`).

Every tested build from `main` is offered until version 1 is released. After that, only releases should be: change when `publish-updates` and `publish-app` run.

## Publishing

Each build from `main` that passes the emulator tests publishes its packages to the [`updates` release](https://github.com/brunoccst/couch-chaos/releases/tag/updates). `updates.json` lists them with their sizes and SHA-256 fingerprints, signed with the same permanent key as the Android app (`apps/android/README.md`). The public half is `apps/update-key.pem`.

The app's own builds have their own lists, `app-android.json` (from the Android workflow) and `app-desktop.json` (from the checks workflow), signed the same way. Android builds are numbered by the Android workflow's run number, and desktop builds by the checks workflow's.
