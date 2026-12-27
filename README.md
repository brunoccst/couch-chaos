# Couch Chaos

An original party game for 3 to 8 players in one room, with one shared screen. Game languages: English, German and Brazilian Portuguese.

Players join the same Wi-Fi, scan the QR code on the shared screen and enter their name. They need no app, account or room code. Everything runs on the local network, with no internet connection needed.

The first game is **Bad Answers Only**: get a prompt, write a funny answer, then vote anonymously for the best one.

## Status

In early development. There is a lobby that phones can join, and no game yet.

- [Hosting on Windows](docs/windows.md)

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
