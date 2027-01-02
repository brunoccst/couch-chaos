# Couch Chaos

An original party game for 3 to 8 players in one room, with one shared screen. Game languages: English, German and Brazilian Portuguese.

## Download

[![Download for Android](https://img.shields.io/badge/Download-Android-2e7d32?style=for-the-badge)](https://github.com/brunoccst/couch-chaos/releases/latest/download/CouchChaos-android.apk)
[![Download for Windows](https://img.shields.io/badge/Download-Windows-1565c0?style=for-the-badge)](https://github.com/brunoccst/couch-chaos/releases/latest/download/CouchChaos-windows-setup.exe)
[![Download for Linux](https://img.shields.io/badge/Download-Linux-b3541e?style=for-the-badge)](https://github.com/brunoccst/couch-chaos/releases/latest/download/CouchChaos-linux.AppImage)
[![Download for macOS](https://img.shields.io/badge/Download-macOS-5e35b1?style=for-the-badge)](https://github.com/brunoccst/couch-chaos/releases/latest/download/CouchChaos-mac.dmg)

Android 10 or later, Windows, Linux and Steam Deck, and Macs with an Apple chip. Each button downloads the newest build, except that the Mac file can be from an older release when the newest has no Mac build yet. [All files and older versions](https://github.com/brunoccst/couch-chaos/releases)

Players join the same Wi-Fi, scan the QR code on the shared screen and enter their name. They need no app, account or room code. Everything runs on the local network, with no internet connection needed.

Games are downloaded from the lobby, so a new install needs internet once. The first game is **Bad Answers Only**: get a prompt, write a funny answer, then vote anonymously for the best one.

The first player to join holds the remote: their phone can also work the lobby, pause, mute, skip quiet moments and end a game, while they play like everyone else.

<a href="https://brunoccst.github.io/couch-chaos/#play-a-round"><img src="docs/demos/play-a-round.webp" width="800" alt="One round, from joining to the winner: the shared screen beside a phone"></a>

▶ **[Watch a round with sound](https://brunoccst.github.io/couch-chaos/#play-a-round)**

**[See how it works](docs/features/README.md)**, feature by feature, and **[see all the games](docs/games/README.md)**, with animations, scenery and music.

## Status

In development. The lobby and Bad Answers Only can be played, and have not yet been tried in a real game night.

- [Hosting on Windows](docs/windows.md)
- [Hosting on Android](docs/android.md)
- [Hosting on macOS](docs/macos.md)
- [Hosting on Linux and Steam Deck](docs/linux.md)

## Development

You need [Node.js](https://nodejs.org/) 22.18 or later.

```powershell
npm ci
npm run check
```

`npm run check` runs the type checks, linting and tests. `npm run format` fixes formatting.

```powershell
npm start                  # build and open the desktop app
npm run build              # build only
npm run check:offline      # fail if the build references an external URL
npx playwright install chromium
npm run test:e2e           # browser tests with simulated phones
npm run package            # Windows installer and portable app in apps/desktop/release
```

`npm run test:desktop` tests the desktop app itself. It needs a build first.

## Pictures in the docs

The animations on [How Couch Chaos works](docs/features/README.md) and [the games page](docs/games/README.md) are filmed from the built app. After a change that can be seen, film them again and commit them. This needs ffmpeg.

```powershell
npm run build
npm run showcase
```

## Music and sound effects

All sound is our own, composed as code in `tools/render-audio`. After changing it, render the files again and commit them:

```powershell
npm run render-audio
```

Every audio, art and font file is listed with its source and licence, in `packages/web/src/assets.json` for the shared pages and in `packages/games/<game>/ui/assets.json` for a game.

## Look

The cut-paper art lives in `packages/web/src` and each game's `ui` folder as code that draws SVG. To see it and hear all the audio on one page, build the preview and open it in a browser:

```powershell
npm run preview-look
start out\preview\index.html
```
