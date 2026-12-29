/**
 * A host as a new install finds it, with a real librarian whose releases are made and signed
 * here. It restarts after each install and removal, on the same port, as the apps do.
 */
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { librarian } from '../apps/desktop/src/librarian.ts';
import { openGame, type Game } from '../apps/desktop/src/shell.ts';
import { publish } from '../tools/publish-updates/publish.ts';
import { test } from './e2e/fixtures.ts';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** A file that arrives in pieces, over a bit more than a second. */
function trickle(data: Buffer, signal: AbortSignal): ReadableStream<Uint8Array> {
  const piece = Math.max(1, Math.ceil(data.length / 8));
  let at = 0;
  return new ReadableStream({
    async pull(controller) {
      await wait(160);
      if (signal.aborted) return controller.error(new Error('aborted'));
      controller.enqueue(new Uint8Array(data.subarray(at, at + piece)));
      at += piece;
      if (at >= data.length) controller.close();
    },
  });
}

/** A new install, whose games all wait in a release made and signed here. */
export const newInstall = test.extend({
  restarts: true,
  // Playwright wants the pattern, also with no fixture in it.
  // eslint-disable-next-line no-empty-pattern
  game: async ({}, use) => {
    const folder = mkdtempSync(path(tmpdir(), 'couch-chaos-new-'));
    const published = fileURLToPath(new URL('../dist-packages', import.meta.url));
    const app = path(folder, 'app');
    cpSync(path(published, 'content'), path(app, 'content'), { recursive: true });
    const keys = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const served = path(folder, 'served');
    publish(published, served, 1, keys);
    const folders = {
      builtIn: app,
      downloaded: { path: path(folder, 'store'), publicKey: keys.publicKey },
    };
    let game: Game;
    const books = librarian(
      {
        url: 'https://updates.invalid/',
        publicKey: keys.publicKey,
        builtIn: app,
        store: folders.downloaded.path,
        // Slow enough to see the bar fill, and to cancel.
        fetch: async (url: string, { signal }) =>
          new Response(
            trickle(readFileSync(path(served, url.slice(url.lastIndexOf('/') + 1))), signal),
          ),
        idle: () => game.host.status().playerCount === 0,
      },
      {
        changed: (library) => game.host.setLibrary(library),
        async installed() {
          const settings = game.host.settings();
          const { port } = game;
          await game.close();
          game = await openGame(folders, [port], { ...start(), settings });
          game.host.setAddresses(['192.168.1.20']);
        },
      },
    );
    const start = () => ({
      library: books.current(),
      onRequest: (request: Parameters<typeof books.handle>[0]) => void books.handle(request),
    });
    game = await openGame(folders, [0], start());
    game.host.setAddresses(['192.168.1.20']);
    // The host is replaced after each install, so this follows the current one.
    await use({
      get port() {
        return game.port;
      },
      get host() {
        return game.host;
      },
      close: () => game.close(),
    } as Game);
    await game.close();
    rmSync(folder, { recursive: true, force: true });
  },
});
