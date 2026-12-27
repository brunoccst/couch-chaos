import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, expect, type Page } from '@playwright/test';
import { openGame, type Game } from '../../apps/desktop/src/shell.ts';

export { expect };

const builtIn = fileURLToPath(new URL('../../apps/desktop/dist/packages', import.meta.url));

/** A game with the built pages. Fails the test if any page asks for something outside it. */
export const test = base.extend<{
  /** Hosts only this game. Without it, the one the app would pick. */
  only: string | null;
  game: Game;
  screen: Page;
  openPhone: (locale?: string) => Promise<Page>;
}>({
  only: [null, { option: true }],

  game: async ({ only }, use) => {
    let folder = builtIn;
    if (only !== null) {
      folder = mkdtempSync(path(tmpdir(), 'couch-chaos-'));
      for (const name of ['content', only]) {
        cpSync(path(builtIn, name), path(folder, name), { recursive: true });
      }
    }
    const game = await openGame({ builtIn: folder }, [0]);
    game.host.setAddresses(['192.168.1.20', '10.0.0.5']);
    await use(game);
    await game.close();
    if (only !== null) rmSync(folder, { recursive: true });
  },

  context: async ({ context, game }, use) => {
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
      if (message.type() === 'error') errors.push(message.text());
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
