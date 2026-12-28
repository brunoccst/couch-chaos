/** A game that was never in the app arrives by download and is played, without an installation. */
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';
import { librarian } from '../../apps/desktop/src/librarian.ts';
import { openGame, type Game } from '../../apps/desktop/src/shell.ts';
import { appWithGames } from '../with-games.ts';
import { publish } from '../../tools/publish-updates/publish.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const builtIn = appWithGames();

test('a new game is downloaded from the lobby and played', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-games-'));
  const sources = join(folder, 'sources');
  cpSync(builtIn, sources, { recursive: true });
  cpSync(join(root, 'dist-test-packages'), sources, { recursive: true });
  const keys = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const served = join(folder, 'served');
  publish(sources, served, 1, keys);

  const folders = {
    builtIn,
    downloaded: { path: join(folder, 'store'), publicKey: keys.publicKey },
  };
  let game: Game;
  const books = librarian(
    {
      url: 'https://updates.test/',
      publicKey: keys.publicKey,
      builtIn,
      store: folders.downloaded.path,
      fetch: (url) =>
        Promise.resolve(new Response(readFileSync(join(served, url.split('/').at(-1)!)))),
      idle: () => game.host.status().playerCount === 0,
    },
    {
      changed: (library) => game.host.setLibrary(library),
      async installed() {
        const settings = game.host.settings();
        const { port } = game;
        await game.close();
        game = await openGame(folders, [port], { ...start(), settings });
      },
    },
  );
  const start = () => ({
    library: books.current(),
    onRequest: (request: Parameters<typeof books.handle>[0]) => void books.handle(request),
  });
  game = await openGame(folders, [0], start());
  game.host.setAddresses(['192.168.1.20']);

  const browser = await chromium.launch();
  const open = async (path: string) => {
    const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
    await page.goto(`http://127.0.0.1:${game.port}${path}`);
    return page;
  };
  try {
    const screen = await open('/screen.html');
    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: 'Check for game updates' }).click();
    await screen.getByRole('button', { name: /^Download Tap First/ }).click();
    const tile = screen.getByRole('button', { name: 'Tap First', exact: true });
    // The card stayed open through the download, and the game is chosen there.
    await tile.click({ timeout: 20_000 });
    await expect(tile).toHaveAttribute('aria-pressed', 'true');
    await screen.getByRole('button', { name: 'Save' }).click();
    await expect(screen.locator('link[href*="/games/tap-first/"]')).toHaveCount(1);

    const phones = [];
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      const phone = await open('/');
      await phone.getByRole('textbox').fill(name);
      await phone.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(phone.getByText('You’re in!')).toBeVisible();
      phones.push(phone);
    }
    await screen.getByRole('button', { name: 'Start' }).click();
    await expect(screen.getByTestId('word')).toHaveText('Now!');
    await phones[1]!.getByRole('button', { name: 'Now!' }).click();
    await expect(phones[1]!.getByTestId('score')).toHaveText('Your score: 1');
  } finally {
    await browser.close();
    await game.close();
    rmSync(folder, { recursive: true, force: true });
  }
});

test('a host without games downloads them all, and can remove every one', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-all-'));
  const sources = appWithGames();
  const app = join(folder, 'app');
  cpSync(join(sources, 'content'), join(app, 'content'), { recursive: true });
  const keys = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const served = join(folder, 'served');
  publish(sources, served, 1, keys);

  const folders = {
    builtIn: app,
    downloaded: { path: join(folder, 'store'), publicKey: keys.publicKey },
  };
  let game: Game;
  // One game is missing from the server at first.
  let broken = true;
  const books = librarian(
    {
      url: 'https://updates.test/',
      publicKey: keys.publicKey,
      builtIn: app,
      store: folders.downloaded.path,
      fetch: (url) => {
        const name = url.split('/').at(-1)!;
        return Promise.resolve(
          broken && name.startsWith('suspiciously-true')
            ? new Response(null, { status: 404 })
            : new Response(readFileSync(join(served, name))),
        );
      },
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

  const browser = await chromium.launch();
  try {
    const open = async (path: string) => {
      const page = await (await browser.newContext({ locale: 'en-GB' })).newPage();
      await page.goto(`http://127.0.0.1:${game.port}${path}`);
      return page;
    };
    const screen = await open('/screen.html');
    await expect(screen.getByTestId('no-game')).toBeVisible();
    await expect(screen.getByTestId('join-url')).toHaveCount(0);
    await expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();

    // A phone that has the address anyway is turned away.
    const early = await open('/');
    await early.getByRole('textbox').fill('Ana');
    await early.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(early.getByRole('alert')).toHaveText('The host has no game yet.');
    await early.close();

    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: 'Check for game updates' }).click();
    const all = screen.getByRole('button', { name: /^Download all/ });
    await all.click();
    const tiles = screen.locator('.games .pick');
    await expect(tiles).toHaveText(['Bad Answers Only', 'That’s Not a Horse'], {
      timeout: 20_000,
    });
    await expect(screen.getByRole('status')).toHaveText('Could not download: 1. Try again.');
    broken = false;
    await all.click();
    await expect(tiles).toHaveCount(3, { timeout: 20_000 });
    await expect(all).toHaveCount(0);

    for (const name of ['Bad Answers Only', 'Suspiciously True', 'That’s Not a Horse']) {
      await screen.getByRole('button', { name: `Remove ${name}` }).click();
      await expect(screen.getByRole('button', { name: `Remove ${name}` })).toHaveCount(0, {
        timeout: 20_000,
      });
    }
    await expect(tiles).toHaveCount(0);
    await expect(all).toBeVisible();
    await screen.locator('dialog [data-back]').click();
    await expect(screen.getByTestId('no-game')).toBeVisible();
  } finally {
    await browser.close();
    await game.close();
    rmSync(folder, { recursive: true, force: true });
    rmSync(sources, { recursive: true, force: true });
  }
});
