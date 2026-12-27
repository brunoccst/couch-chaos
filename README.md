# Couch Chaos

An original party game for 3 to 8 players in one room, with one shared screen. Game languages: English, German and Brazilian Portuguese.

Players join the same Wi-Fi, scan the QR code on the shared screen and enter their name. They need no app, account or room code. Everything runs on the local network, with no internet connection needed.

The first game is **Bad Answers Only**: get a prompt, write a funny answer, then vote anonymously for the best one.

## Status

In early development. There is nothing to play yet.

## Development

You need [Node.js](https://nodejs.org/) 22.18 or later.

```powershell
npm ci
npm run check
```

`npm run check` runs the type checks, linting and tests. `npm run format` fixes formatting.

`node tools/check-offline/cli.ts <build folder>` fails if a build references an external URL.

## Music and sound effects

All sound is our own, composed as code in `tools/render-audio`. After changing it, render the files again and commit them:

```powershell
npm run render-audio
```

Every audio, art and font file under `packages/web/src` is listed with its source and licence in `packages/web/src/assets.json`.

## Look

The cut-paper art lives in `packages/web/src` as code that draws SVG. To see it and hear all the audio on one page, build the preview and open it in a browser:

```powershell
npm run preview-look
start out\preview.html
```
