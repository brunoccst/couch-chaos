import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { addGames } from './games.ts';

const appFolder = fileURLToPath(new URL('../../apps/desktop', import.meta.url));
/** Set to test a packaged build instead of the source folder. */
const packaged = process.env.COUCH_CHAOS_EXECUTABLE;

// The simulated phone must reach the host directly, whatever proxy the machine uses.
test.use({ launchOptions: { args: ['--proxy-server=direct://'] } });

let app: ElectronApplication;
let window: Page;
/** Stands in for the internet: everything that is not this device goes to it. */
let internet: Server;
const outside: string[] = [];

test.beforeAll(async () => {
  await addGames(packaged);
  // Chromium's sandbox needs a user account that CI containers on Linux do not offer.
  const sandbox = process.platform === 'linux' ? ['--no-sandbox'] : [];
  internet = createServer((request, response) => {
    outside.push(request.url!);
    response.writeHead(403).end();
  });
  internet.on('connect', (request, socket) => {
    outside.push(request.url!);
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
  });
  await new Promise<void>((resolve) => internet.listen(0, '127.0.0.1', resolve));
  const proxy = `--proxy-server=127.0.0.1:${(internet.address() as AddressInfo).port}`;

  const args = [...sandbox, proxy];
  app = await _electron.launch(
    packaged ? { executablePath: packaged, args } : { args: [...args, appFolder] },
  );
  window = await app.firstWindow();
});

test.afterAll(async () => {
  await app.evaluate(({ app }) => app.exit(0));
  internet.close();
});

test('shows the lobby with a join address', async () => {
  await expect(window.getByRole('heading', { name: 'Couch Chaos' })).toBeVisible();
  await expect(window.getByTestId('join-url')).toContainText(/^http:\/\/\d+\.\d+\.\d+\.\d+:\d+\/$/);
});

test('cannot load anything from outside the game', async () => {
  const result = await window.evaluate(async () => {
    try {
      await fetch('http://192.0.2.1/', { signal: AbortSignal.timeout(2000) });
      return 'loaded';
    } catch (error) {
      return (error as Error).name;
    }
  });
  expect(result).toBe('TypeError');
});

test('a phone joins, and closing the app then asks first', async ({ browser }) => {
  // The address on screen, as a phone would use it, not the loopback address.
  const joinUrl = await window.getByTestId('join-url').innerText();
  const phone = await browser.newPage();
  await phone.goto(joinUrl);
  await phone.getByRole('textbox').fill('Ana');
  await phone.locator('button[type=submit]').click();
  await expect(window.getByTestId('players').getByRole('listitem')).toHaveText(['Ana']);

  // Answer the dialog with "Keep open".
  await app.evaluate(({ BrowserWindow, dialog }) => {
    const calls = globalThis as typeof globalThis & { dialogs?: number };
    calls.dialogs = 0;
    dialog.showMessageBoxSync = () => {
      calls.dialogs! += 1;
      return 0;
    };
    BrowserWindow.getAllWindows()[0]!.close();
  });
  expect(await app.evaluate(() => (globalThis as { dialogs?: number }).dialogs)).toBe(1);
  await expect(window.getByTestId('players')).toBeVisible();
  await phone.close();
});

test('asks nothing of the internet, even in the background', async () => {
  // Chromium starts its own downloads a moment after start.
  await window.waitForTimeout(5000);
  // With nobody joined, the app may ask GitHub for updates, and nothing else. The request may
  // already have been made when the app started.
  expect(outside.filter((address) => address !== 'github.com:443')).toEqual([]);
});
