/** A game that was never in the app arrives by download and is played, without an installation. */
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, expect, test } from '@playwright/test';
import { librarian } from '../../apps/desktop/src/librarian.ts';
import { openGame, type Game } from '../../apps/desktop/src/shell.ts';
import { publish } from '../../tools/publish-updates/publish.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));
const builtIn = join(root, 'apps/desktop/dist/packages');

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
