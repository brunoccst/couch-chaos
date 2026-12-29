import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { openGame, type Game } from '../../apps/desktop/src/shell.ts';
import { appWithGames } from '../with-games.ts';

export { expect };

const builtIn = appWithGames();

/** Where the games that the app does not carry are built: unreleased ones, then published ones. */
const extraGames = ['../../dist-later-packages', '../../dist-packages'].map((folder) =>
  fileURLToPath(new URL(folder, import.meta.url)),
);

/** A game with the built pages. Fails the test if any page asks for something outside it. */
export const test = base.extend<{
  /** The id of a game that the app does not carry, to have it installed for a test. */
  laterGame: string | null;
  /** Start with no game installed, as a new app does. */
  noGames: boolean;
  /** The host restarts during the test, so that a screen may find nobody there for a moment. */
  restarts: boolean;
  game: Game;
  screen: Page;
  openPhone: (locale?: string) => Promise<Page>;
}>({
  laterGame: [null, { option: true }],
  noGames: [false, { option: true }],
  restarts: [false, { option: true }],

  game: async ({ laterGame, noGames }, use) => {
    let folder = builtIn;
    if (noGames) {
      folder = mkdtempSync(path(tmpdir(), 'couch-chaos-bare-'));
      cpSync(path(builtIn, 'content'), path(folder, 'content'), { recursive: true });
    }
    if (laterGame !== null) {
      folder = mkdtempSync(path(tmpdir(), 'couch-chaos-later-'));
      cpSync(builtIn, folder, { recursive: true });
      const from = extraGames.find((built) => existsSync(path(built, laterGame)))!;
      cpSync(path(from, laterGame), path(folder, laterGame), { recursive: true });
    }
    const game = await openGame({ builtIn: folder }, [0]);
    game.host.setAddresses(['192.168.1.20', '10.0.0.5']);
    await use(game);
    await game.close();
    if (folder !== builtIn) rmSync(folder, { recursive: true, force: true });
  },

  context: async ({ context, game, restarts }, use) => {
    const outside: string[] = [];
    const watch = (url: string) => {
      const { protocol, host } = new URL(url);
      if (protocol !== 'data:' && host !== `127.0.0.1:${game.port}`) outside.push(url);
    };
    context.on('request', (request) => watch(request.url()));
    const errors: string[] = [];
    context.on('page', (page) => page.on('websocket', (socket) => watch(socket.url())));
    // Includes anything the content security policy blocks.
    context.on('console', (message) => {
      if (message.type() !== 'error') return;
      if (restarts && message.text().includes('ERR_CONNECTION_REFUSED')) return;
      errors.push(message.text());
    });
    await use(context);
    expect(errors, 'errors in the page').toEqual([]);
    expect(outside, 'requests that left the host').toEqual([]);
  },

  screen: async ({ context, game }, use) => {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${game.port}/screen.html`);
    await use(page);
  },

  openPhone: async ({ browser, game }, use) => {
    const contexts: Awaited<ReturnType<typeof browser.newContext>>[] = [];
    const outside: string[] = [];
    const errors: string[] = [];
    await use(async (locale = 'en-GB') => {
      // Each phone has its own storage, like a real one.
      const context = await browser.newContext({
        locale,
        viewport: { width: 375, height: 740 },
      });
      contexts.push(context);
      context.on('request', (request) => {
        if (new URL(request.url()).host !== `127.0.0.1:${game.port}`) outside.push(request.url());
      });
      context.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      const page = await context.newPage();
      await page.goto(`http://127.0.0.1:${game.port}/`);
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(errors, 'errors on a phone').toEqual([]);
    expect(
      outside.filter((url) => !url.startsWith('data:')),
      'requests that left the host',
    ).toEqual([]);
  },
});

export async function join(phone: Page, name: string): Promise<void> {
  await phone.getByRole('textbox').fill(name);
  await phone.getByRole('button', { name: 'Join', exact: true }).click();
}

/** Changes the language in the lobby's settings. The buttons are found in any language. */
export async function setLanguage(screen: Page, language: string): Promise<void> {
  await screen.locator('.top button').click();
  await screen.locator('dialog select').selectOption(language);
  await screen.locator('dialog .save').click();
  await expect(screen.locator('dialog')).toHaveCount(0);
}
