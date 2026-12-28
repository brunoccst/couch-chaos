import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { _electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { addGames } from './games.ts';

const appFolder = fileURLToPath(new URL('../../apps/desktop', import.meta.url));
const packaged = process.env.COUCH_CHAOS_EXECUTABLE;
/** Set to the "vendor:product" of the controller to imitate. Linux only, see virtual_pad.py. */
const virtualPad = process.env.VIRTUAL_PAD;

test.use({ launchOptions: { args: ['--proxy-server=direct://'] } });
test.skip(!virtualPad, 'needs a Linux kernel that can create a virtual controller');

let pad: ChildProcessWithoutNullStreams;
let tap: (name: 'a' | 'b' | 'up' | 'down' | 'left' | 'right') => Promise<void>;
let app: ElectronApplication;
let window: Page;

test.beforeAll(async () => {
  await addGames(packaged);
  const script = fileURLToPath(new URL('virtual_pad.py', import.meta.url));
  pad = spawn('/usr/bin/python3', [script, virtualPad!]);
  pad.stderr.pipe(process.stderr);
  const lines = createInterface({ input: pad.stdout })[Symbol.asyncIterator]();
  expect((await lines.next()).value).toBe('ready');
  tap = async (name) => {
    pad.stdin.write(`${name}\n`);
    expect((await lines.next()).value).toBe('ok');
  };

  const args = ['--no-sandbox'];
  app = await _electron.launch(
    packaged ? { executablePath: packaged, args } : { args: [...args, appFolder] },
  );
  window = await app.firstWindow();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.focus());
});

test.afterAll(async () => {
  await app?.evaluate(({ app }) => app.exit(0));
  pad.stdin.end();
});

test('a controller chooses the rounds and starts a game', async ({ browser }) => {
  const joinUrl = await window.getByTestId('join-url').innerText();
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await (await browser.newContext()).newPage();
    await phone.goto(joinUrl);
    await phone.getByRole('textbox').fill(name);
    await phone.locator('button[type=submit]').click();
  }
  const start = window.getByRole('button', { name: 'Start' });
  await expect(start).toBeEnabled();

  // A page only learns of a controller once it is used. B does nothing in the lobby.
  await tap('b');
  await expect
    .poll(() => window.evaluate(() => navigator.getGamepads().find((found) => found)?.mapping))
    .toBe('standard');

  await tap('down');
  await expect(start).toBeFocused();
  await tap('left');
  await expect(window.getByTestId('game')).toBeFocused();
  await tap('down');
  await expect(window.getByLabel('Rounds')).toBeFocused();
  await tap('left');
  await expect(window.getByLabel('Rounds')).toHaveValue('3');
  await tap('up');
  await tap('right');
  await expect(start).toBeFocused();
  await tap('a');
  await expect(window.getByTestId('intro-step')).toBeVisible();
});
