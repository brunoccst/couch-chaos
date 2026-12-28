/**
 * Films how each feature is used, for docs/features/README.md. Run with `npm run showcase`, or
 * `npm run showcase -- features` for these alone, after `npm run build`. Needs ffmpeg.
 */
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BrowserContext, Locator, Page } from '@playwright/test';
import { WebSocket } from 'ws';
import { librarian, type Librarian } from '../../apps/desktop/src/librarian.ts';
import { openGame } from '../../apps/desktop/src/shell.ts';
import { expect, join, test } from '../../tests/e2e/fixtures.ts';
import { publishApp } from '../publish-updates/publish.ts';
import { Reel, wait } from './reel.ts';

const media = fileURLToPath(new URL('../../docs/features/media', import.meta.url));
mkdirSync(media, { recursive: true });

const button = (within: Page | Locator, name: string) =>
  within.getByRole('button', { name, exact: true });

/** Rings where a finger or a mouse presses, so that a GIF shows what was tapped. */
async function showTaps(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    addEventListener(
      'pointerdown',
      (event) => {
        const ring = document.createElement('div');
        // Set one by one: the page's content security policy allows no style attribute.
        Object.assign(ring.style, {
          position: 'fixed',
          left: `${event.clientX - 22}px`,
          top: `${event.clientY - 22}px`,
          width: '36px',
          height: '36px',
          borderRadius: '50%',
          border: '4px solid #ff2d75',
          background: '#ff2d7555',
          pointerEvents: 'none',
          zIndex: '2147483647',
        });
        // Inside an open dialog, which is drawn above everything else.
        const target = event.target instanceof Element ? event.target.closest('dialog') : null;
        (target ?? document.body).append(ring);
        setTimeout(() => ring.remove(), 450);
      },
      true,
    );
  });
}

const shared = (screen: Page) => screen.setViewportSize({ width: 1280, height: 800 });

async function prepare(screen: Page): Promise<void> {
  await showTaps(screen.context());
  await shared(screen);
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();
}

async function phoneWithTaps(openPhone: () => Promise<Page>): Promise<Page> {
  const phone = await openPhone();
  await showTaps(phone.context());
  await phone.reload();
  return phone;
}

async function seat(openPhone: () => Promise<Page>, names: string[]): Promise<Page[]> {
  const phones: Page[] = [];
  for (const name of names) {
    const phone = await phoneWithTaps(openPhone);
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  return phones;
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

test('join', async ({ screen, openPhone }) => {
  await prepare(screen);
  await seat(openPhone, ['Ben', 'Cleo']);
  const phone = await phoneWithTaps(openPhone);
  const reel = new Reel(screen, phone);
  await reel.roll(() =>
    steps(
      () => phone.getByRole('textbox').pressSequentially('Ana', { delay: 180 }),
      () => button(phone, 'Join').click(),
      () => wait(1200),
    ),
  );
  save(reel, 'join');
});

test('reconnect', async ({ screen, openPhone }) => {
  await prepare(screen);
  const [ana] = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const reel = new Reel(screen, ana!);
  await reel.roll(() =>
    steps(
      () => ana!.goto('about:blank'),
      () => wait(1500),
      () => ana!.goBack(),
      () => wait(1500),
    ),
  );
  save(reel, 'reconnect');
});

test('lobby-settings', async ({ screen, openPhone }) => {
  await prepare(screen);
  await seat(openPhone, ['Ana', 'Ben', 'Cleo', 'Dan']);
  const reel = new Reel(screen);
  await reel.roll(() =>
    steps(
      () => screen.getByLabel('Rounds').selectOption('5'),
      () => button(screen, 'Settings').click(),
      () => screen.getByLabel('Calm animations').check(),
      () => screen.locator('dialog select').selectOption('de'),
      () => screen.locator('dialog .save').click(),
      () => button(screen, 'Spieler verwalten').click(),
      () =>
        screen
          .getByRole('listitem')
          .filter({ hasText: 'Dan' })
          .getByRole('button', { name: 'Entfernen' })
          .click(),
      () => screen.locator('dialog .save').click(),
    ),
  );
  save(reel, 'lobby-settings', 640);
});

test('choose-game', async ({ screen, openPhone }) => {
  await prepare(screen);
  await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const reel = new Reel(screen);
  await reel.roll(() =>
    steps(
      () => screen.getByTestId('game').click(),
      () => screen.getByRole('button', { name: 'Suspiciously True', exact: true }).click(),
      () => button(screen, 'Save').click(),
    ),
  );
  save(reel, 'choose-game', 640);
});

test('remote', async ({ screen, openPhone }) => {
  await prepare(screen);
  const [ana] = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const reel = new Reel(screen, ana!);
  const sheet = ana!.getByRole('dialog', { name: 'You have the remote' });
  await reel.roll(() =>
    steps(
      () => ana!.getByLabel('Rounds').selectOption('3'),
      () => button(ana!, 'Start').click(),
      () => button(ana!, 'Remote').click(),
      () => button(sheet, 'Pause').click(),
      () => button(sheet, 'Resume').click(),
      () => button(sheet, 'Mute TV').click(),
      () => button(sheet, 'End game').click(),
      () => button(sheet, 'Tap again to end the game').click(),
    ),
  );
  save(reel, 'remote');
});

test('during-a-game', async ({ screen, openPhone }) => {
  await prepare(screen);
  await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const reel = new Reel(screen);
  await reel.roll(() =>
    steps(
      () => button(screen, 'Start').click(),
      () => wait(1500),
      () => button(screen, 'Pause').click(),
      () => button(screen, 'Resume').click(),
      () => button(screen, 'Skip').click(),
      () => screen.locator('.toolbar').getByRole('button', { name: 'Settings' }).click(),
      () => button(screen, 'End game').click(),
      () => button(screen, 'Press again to end the game').click(),
    ),
  );
  save(reel, 'during-a-game', 640);
});

test('controller', async ({ screen, openPhone }) => {
  await prepare(screen);
  // Stands in for a controller, which a test browser does not have.
  await screen.addInitScript(() => {
    const pressed = new Set<number>();
    Object.assign(window, { pressed });
    navigator.getGamepads = () => [
      {
        axes: [0, 0],
        buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.has(i) })),
      } as unknown as Gamepad,
    ];
  });
  await screen.reload();
  await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const press = (code: number) => async () => {
    const set = (down: boolean) =>
      screen.evaluate(
        ([b, on]) => {
          const { pressed } = window as unknown as { pressed: Set<number> };
          if (on) pressed.add(b as number);
          else pressed.delete(b as number);
        },
        [code, down] as const,
      );
    await set(true);
    await wait(120);
    await set(false);
  };
  const [A, DOWN, LEFT, RIGHT, UP] = [0, 13, 14, 15, 12];
  const reel = new Reel(screen);
  await reel.roll(() =>
    steps(
      press(DOWN),
      press(LEFT),
      press(DOWN),
      press(LEFT),
      press(UP),
      press(RIGHT),
      press(A),
      press(DOWN),
      press(RIGHT),
      press(A),
    ),
  );
  save(reel, 'controller', 640);
});

test('second-screen', async ({ screen, openPhone, browser, game }) => {
  await prepare(screen);
  await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  // A screen on the network's own address is another device to the host.
  const address = Object.values(networkInterfaces())
    .flat()
    .find((entry) => entry?.family === 'IPv4' && !entry.internal)!.address;
  const context = await browser.newContext({
    locale: 'en-GB',
    viewport: { width: 1280, height: 800 },
  });
  await showTaps(context);
  const other = await context.newPage();
  const origin = `http://${address}:${game.port}`;
  // Its socket is carried by this process, as a test browser may be kept from other addresses.
  await other.routeWebSocket(/\/ws$/, (page) => {
    const server = new WebSocket(`ws://${address}:${game.port}/ws`, { origin });
    const early: string[] = [];
    page.onMessage((message) => {
      if (server.readyState === WebSocket.OPEN) server.send(message);
      else early.push(String(message));
    });
    server.on('open', () => early.forEach((message) => server.send(message)));
    server.on('message', (message) => page.send(String(message)));
  });
  await other.goto(`${origin}/screen.html`);
  await expect(other.getByText('Scan to join')).toBeVisible();
  const reel = new Reel(screen, other);
  await reel.roll(() =>
    steps(
      () => wait(1500),
      () => button(screen, 'Player settings').click(),
      () => screen.locator('dialog .screens button').click(),
      () => screen.locator('dialog .save').click(),
      () => wait(1500),
    ),
  );
  save(reel, 'second-screen');
  await context.close();
});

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
