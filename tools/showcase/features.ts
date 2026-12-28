/**
 * Films how each feature is used, for docs/features/README.md. Run with `npm run showcase`, or
 * `npm run showcase -- features` for these alone, after `npm run build`. Needs ffmpeg.
 */
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { librarian, type Librarian } from '../../apps/desktop/src/librarian.ts';
import { openGame } from '../../apps/desktop/src/shell.ts';
import { expect, test } from '../../tests/e2e/fixtures.ts';
import { publishApp } from '../publish-updates/publish.ts';
import { Reel, wait } from './reel.ts';
import { showTaps } from './taps.ts';

const media = fileURLToPath(new URL('../../docs/features/media', import.meta.url));
mkdirSync(media, { recursive: true });

const button = (within: Page | Locator, name: string) =>
  within.getByRole('button', { name, exact: true });

const shared = (screen: Page) => screen.setViewportSize({ width: 1280, height: 800 });

async function prepare(screen: Page): Promise<void> {
  await showTaps(screen.context());
  await shared(screen);
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();
}

/** Each step, followed by a pause to see what it did. */
async function steps(...actions: (() => Promise<unknown>)[]): Promise<void> {
  await wait(900);
  for (const action of actions) {
    await action();
    await wait(1100);
  }
}

function save(reel: Reel, name: string, width = 800): void {
  reel.hold(2000);
  reel.save(`${media}/${name}.webp`, width);
}

test('prompts', async ({ screen }) => {
  // The button is only there in the Android app, which gives the page this object.
  await screen.addInitScript(() => {
    Object.assign(window, { CouchChaosShell: { importPrompts: () => {} } });
  });
  await prepare(screen);
  await screen.getByTestId('game').click();
  await expect(button(screen, 'Import prompts')).toBeVisible();
  await button(screen, 'Import prompts').focus();
  await screen.screenshot({ path: `${media}/import-prompts.png`, scale: 'css' });
});

const builtIn = fileURLToPath(new URL('../../apps/desktop/dist/packages', import.meta.url));

/** A host that is told of a newer app, from a release made and signed here. */
const withNewApp = test.extend({
  // Playwright wants the pattern, also with no fixture in it.
  // eslint-disable-next-line no-empty-pattern
  game: async ({}, use) => {
    const folder = mkdtempSync(path(tmpdir(), 'couch-chaos-release-'));
    const keys = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const served = path(folder, 'served');
    mkdirSync(served);
    const installer = path(folder, 'CouchChaos-Setup.exe');
    writeFileSync(installer, Buffer.alloc(3 * 1024 * 1024));
    publishApp('desktop', 2, { windows: installer }, served, keys);

    let books: Librarian | null = null;
    const settings = {
      url: 'https://updates.invalid/',
      publicKey: keys.publicKey,
      builtIn,
      store: path(folder, 'store'),
      idle: () => true,
      app: { build: 1, platform: 'windows' as const },
      fetch: async (url: string) => {
        // Slow enough to see that something is happening.
        await wait(1500);
        return new Response(readFileSync(path(served, url.slice(url.lastIndexOf('/') + 1))));
      },
    };
    const game = await openGame({ builtIn }, [0], {
      library: { auto: true, state: 'idle', appCheck: 'idle', available: [] },
      onRequest: (request) => void books!.handle(request),
    });
    books = librarian(settings, {
      changed: (library) => game.host.setLibrary(library),
      installed: async () => {},
    });
    game.host.setAddresses(['192.168.1.20']);
    await use(game);
    await game.close();
    rmSync(folder, { recursive: true, force: true });
  },
});

withNewApp('app-update', async ({ screen }) => {
  await prepare(screen);
  const reel = new Reel(screen);
  await reel.roll(() =>
    steps(
      () => screen.locator('.top button').click(),
      () => button(screen, 'Check for app updates').click(),
      () => wait(1500),
      () => screen.getByRole('button', { name: /^Update the app/ }).click(),
      () => wait(1500),
    ),
  );
  save(reel, 'app-update', 640);
});
