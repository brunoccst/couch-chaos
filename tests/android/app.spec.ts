// Runs against the app installed on an emulator. Phones are browsers on this computer.
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { expect, test, chromium, type Browser, type Page } from '@playwright/test';
import { WebSocket } from 'ws';
import { FIRST_GAMES, LIST_FILE, packName } from '../../packages/packs/src/index.ts';
import { publish, publishApp } from '../../tools/publish-updates/publish.ts';

const APP = 'party.couchchaos.host';
/** The app's own port on the emulator. */
const APP_PORT = 8321;
/** Reaches the app from the emulator itself, so it counts as the host device. */
const HOST_URL = 'http://127.0.0.1:18321';
/** Reaches the app over the emulator's network, like a phone on the Wi-Fi. */
const PHONE_URL = 'http://127.0.0.1:15000';

// With a limit, because a command that never returns would hang the whole run: the test's own
// timeout cannot fire while this waits.
const adb = (...args: string[]) =>
  execFileSync('adb', args, { maxBuffer: 32 * 1024 * 1024, timeout: 120_000 });
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let browser: Browser;

/*
 * The app is pointed at a source of updates on this computer, so that no test depends on what
 * is published. It serves nothing until a test puts a release there.
 */
const UPDATES_PORT = 18400;
const keys = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
let updates: Server;
let release: string | null = null;
/** Packages stop halfway, as on a connection that has stopped answering. */
let stall = false;
let asked: string[] = [];

/** Puts a file into the app's own folder. */
function give(name: string, content: string): void {
  const file = path(mkdtempSync(path(tmpdir(), 'app-file-')), name);
  writeFileSync(file, content);
  adb('push', file, `/data/local/tmp/${name}`);
  adb('shell', 'run-as', APP, 'mkdir', '-p', 'files');
  adb('shell', 'run-as', APP, 'cp', `/data/local/tmp/${name}`, `files/${name}`);
}

const appAnswers = async () => {
  try {
    return (await fetch(`${PHONE_URL}/`, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
};

/** The middle of the first element whose tag holds `part`. */
const middleOf = (screen: string, part: string): [string, string] | null => {
  const node = [...screen.matchAll(/<node [^>]*>/g)]
    .map((match) => match[0])
    .find((tag) => tag.toLowerCase().includes(part.toLowerCase()));
  const [, left, top, right, bottom] = node?.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) ?? [];
  if (!left) return null;
  const middle = (a?: string, b?: string) => String((Number(a) + Number(b)) / 2);
  return [middle(left, right), middle(top, bottom)];
};

/**
 * What Android has on screen, as XML. Empty if Android could not tell just now. A slow
 * emulator can report its own launcher as not responding on top of the app: that dialog is
 * closed here. One about this app is left to fail the test.
 */
const onScreen = () => {
  try {
    adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
    const screen = adb('shell', 'cat', '/sdcard/ui.xml').toString();
    const close = middleOf(screen, 'resource-id="android:id/aerr_close"');
    if (!close || screen.includes('Couch Chaos isn')) return screen;
    adb('shell', 'input', 'tap', ...close);
    return '';
  } catch {
    return '';
  }
};

/** Waits for a text to show on, or to leave, the device's screen. */
const shows = (text: string) => expect.poll(onScreen, { timeout: 30_000 }).toContain(text);
const hides = (text: string) => expect.poll(onScreen, { timeout: 30_000 }).not.toContain(text);

// `-W` waits for the app to appear, and never returns if Android drops the start.
const open = () =>
  execFileSync('adb', ['shell', 'am', 'start', '-W', '-n', `${APP}/.MainActivity`], {
    timeout: 30_000,
  });
const back = () => adb('shell', 'input', 'keyevent', 'BACK');

/** Taps the dialog button with this text. */
const tap = (label: string) => {
  const place = middleOf(onScreen(), `text="${label}"`);
  if (!place) throw new Error(`No "${label}" on screen`);
  adb('shell', 'input', 'tap', ...place);
};

/** A browser with its own storage, like a real phone. */
async function phone(): Promise<Page> {
  const context = await browser.newContext({
    locale: 'en-GB',
    viewport: { width: 375, height: 740 },
  });
  const page = await context.newPage();
  await page.goto(`${PHONE_URL}/`);
  return page;
}

async function join(page: Page, name: string): Promise<void> {
  await page.getByRole('textbox').fill(name);
  await page.getByRole('button', { name: 'Join', exact: true }).click();
  // Wait for the game's answer. An emulator can take a while.
  try {
    await expect(page.getByText('You’re in!').or(page.getByRole('alert'))).toBeVisible({
      timeout: 30_000,
    });
  } catch (error) {
    const shown = await page.locator('body').innerText();
    console.log(`::notice title=Phone of ${name}::${shown.replaceAll('\n', ' | ')}`);
    throw error;
  }
}

async function sharedScreen(url = HOST_URL): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${url}/screen.html`);
  return page;
}

const players = (screen: Page) => screen.getByTestId('players').getByRole('listitem');

test.beforeAll(async () => {
  // Updates are unpacked in memory, so a failure is easier to read with the app's limit at hand.
  const limit = (name: string) => adb('shell', 'getprop', `dalvik.vm.${name}`).toString().trim();
  console.log(`App heap: ${limit('heapsize')}, without largeHeap ${limit('heapgrowthlimit')}`);
  browser = await chromium.launch();
  // Needed to end the engine's process. This restarts adb, so it comes before the forwarding.
  // adb sometimes refuses the first time on a freshly started emulator.
  await expect(() => adb('root')).toPass({ timeout: 60_000 });
  adb('wait-for-device');
  adb('forward', 'tcp:18321', `tcp:${APP_PORT}`);
  adb('emu', 'redir', 'add', `tcp:15000:${APP_PORT}`);
  // A slow emulator reports its own launcher as not responding, on top of the app.
  adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');

  updates = createServer((request, response) => {
    asked.push(request.url!);
    if (!release) {
      response.writeHead(404).end();
      return;
    }
    try {
      const data = readFileSync(path(release, path('/', request.url!)));
      if (stall && request.url!.endsWith('.pack')) {
        response.writeHead(200, { 'Content-Length': data.length });
        response.write(data.subarray(0, data.length / 2));
      } else {
        response.end(data);
      }
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => updates.listen(UPDATES_PORT, '127.0.0.1', resolve));
  adb('reverse', `tcp:${UPDATES_PORT}`, `tcp:${UPDATES_PORT}`);
  const url = `http://127.0.0.1:${UPDATES_PORT}/`;
  give('update-source.json', JSON.stringify({ url, publicKey: keys.publicKey }));
});

test.afterAll(async () => {
  await browser.close();
  updates.close();
  adb('shell', 'run-as', APP, 'rm', 'files/update-source.json');
});

/**
 * The app carries no games, so the first three are put where its downloads go, signed with the
 * key of the tests. Does nothing to games that are there already.
 */
function installGames(): void {
  const there = adb('shell', 'run-as', APP, 'sh', '-c', "'ls files/packages 2>/dev/null || true'")
    .toString()
    .split(/\s+/);
  const missing = FIRST_GAMES.filter((id) => !there.includes(id));
  if (!missing.length) return;
  const sources = mkdtempSync(path(tmpdir(), 'games-'));
  for (const id of missing) {
    cpSync(path('dist-packages', id), path(sources, id), { recursive: true });
  }
  const out = mkdtempSync(path(tmpdir(), 'games-release-'));
  const list = publish(sources, out, 1, keys);
  const store = mkdtempSync(path(tmpdir(), 'games-store-'));
  for (const entry of list.packages) {
    const folder = path(store, entry.id, String(entry.version));
    mkdirSync(folder, { recursive: true });
    cpSync(path(out, packName(entry)), path(folder, 'package.pack'));
    cpSync(path(out, LIST_FILE), path(folder, 'list.json'));
  }
  adb('shell', 'rm', '-rf', '/data/local/tmp/games');
  adb('push', store, '/data/local/tmp/games');
  // adb makes folders that the app may pass through, but not list.
  adb('shell', 'chmod', '-R', 'a+rX', '/data/local/tmp/games');
  adb('shell', 'run-as', APP, 'mkdir', '-p', 'files/packages');
  adb('shell', 'run-as', APP, 'cp', '-r', '/data/local/tmp/games/.', 'files/packages/');
}

test.beforeEach(async () => {
  adb('shell', 'am', 'force-stop', APP);
  installGames();
  adb('logcat', '-c');
  open();
  await expect.poll(appAnswers, { timeout: 60_000 }).toBe(true);
});

// Playwright requires the braces, even when nothing is taken from them.
// eslint-disable-next-line no-empty-pattern
test.afterEach(async ({}, info) => {
  await Promise.all(browser.contexts().map((context) => context.close()));
  await info.attach('tablet', {
    body: adb('exec-out', 'screencap', '-p'),
    contentType: 'image/png',
  });
  const log = adb('logcat', '-d').toString();
  await info.attach('logcat', { body: log, contentType: 'text/plain' });
  if (info.status !== info.expectedStatus) {
    const lines = log
      .split('\n')
      .filter((line) =>
        /couchchaos|CouchChaos|AndroidRuntime|lowmemorykiller|lmkd|ANR in/.test(line),
      );
    // A notice shows on the run's summary, where the log itself may be out of reach.
    console.log(`::notice title=Log of "${info.title}"::${lines.slice(-40).join('%0A')}`);
    // What the app itself wrote, and what led up to any failure in it.
    const own = log.split('\n').filter((line) => / CouchChaos *:|^\s+at |Exception/.test(line));
    console.log(`::notice title=App log of "${info.title}"::${own.slice(-40).join('%0A')}`);
  }
});

test('phones join, keep their seats after a reload, and only the first has the remote', async () => {
  const screen = await sharedScreen();
  await expect(screen.getByTestId('join-url')).toContainText(`:${APP_PORT}`);
  const ana = await phone();
  const ben = await phone();
  await join(ana, 'Ana');
  await join(ben, 'Ben');
  await expect(players(screen)).toHaveText(['Ana', 'Ben']);

  await ana.reload();
  await expect(ana.getByText('You’re in!')).toBeVisible();
  await expect(ana.getByTestId('remote')).toBeVisible();
  await expect(ben.getByTestId('remote')).toHaveCount(0);
  await screen.reload();
  await expect(players(screen)).toHaveText(['Ana', 'Ben']);

  // The same screen from another device only watches.
  const watching = await sharedScreen(PHONE_URL);
  await expect(players(watching)).toHaveText(['Ana', 'Ben']);
  await expect(watching.getByRole('combobox')).toHaveCount(0);
  await screen.getByRole('button', { name: 'Settings', exact: true }).click();
  await screen.locator('dialog select').selectOption('de');
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect(watching.getByText('Zum Mitspielen scannen')).toBeVisible();
});

test('eight phones fill the game, names are unique and a lost phone is noticed', async () => {
  const screen = await sharedScreen();
  const phones: Page[] = [];
  for (let number = 1; number <= 8; number += 1) {
    phones.push(await phone());
    await join(phones.at(-1)!, `P${number}`);
  }
  await expect(players(screen)).toHaveCount(8);

  const ninth = await phone();
  await join(ninth, 'Late');
  await expect(ninth.getByRole('alert')).toHaveText('The game is full.');

  await phones[0]!.context().close();
  await expect(players(screen).first()).toHaveText('P1 (away)', { timeout: 20_000 });
});

test('the tablet shows the shared screen with the players', async () => {
  const ana = await phone();
  await join(ana, 'Ana');
  // Android can read the text that its own WebView draws.
  await shows('Scan to join');
  await shows('Ana');
});

test('back closes an open card, and offers to close the app when none is open', async () => {
  const ana = await phone();
  await join(ana, 'Ana');
  // On the tablet itself, since "back" reaches no other screen.
  await shows('Ana');
  await shows('Bad Answers Only');
  // A slow emulator can fail to tell what is on screen just then, so it is asked until it does.
  let button: string[] | null = null;
  await expect
    .poll(() => (button = middleOf(onScreen(), 'Bad Answers Only')), { timeout: 30_000 })
    .not.toBeNull();
  adb('shell', 'input', 'tap', ...button!);
  await shows('Choose a game');

  back();
  await hides('Choose a game');
  expect(onScreen()).not.toContain('Close Couch Chaos?');

  back();
  await shows('Close Couch Chaos?');
});

test('a full round, with the host’s own prompt file', async () => {
  // Put a file where an import leaves it, then start the app afresh.
  const file = path(mkdtempSync(path(tmpdir(), 'prompts-')), 'prompts.json');
  writeFileSync(file, JSON.stringify([{ id: 'mine', en: 'A prompt of our own' }]));
  adb('push', file, '/data/local/tmp/prompts.json');
  adb('shell', 'run-as', APP, 'mkdir', '-p', 'files');
  adb('shell', 'run-as', APP, 'cp', '/data/local/tmp/prompts.json', 'files/prompts.json');
  adb('shell', 'am', 'force-stop', APP);
  open();
  await expect.poll(appAnswers, { timeout: 60_000 }).toBe(true);

  try {
    const screen = await sharedScreen();
    const phones: Page[] = [];
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      phones.push(await phone());
      await join(phones.at(-1)!, name);
    }
    const [ana, ben, cleo] = phones as [Page, Page, Page];
    const press = (page: Page, name: string) =>
      page.getByRole('button', { name, exact: true }).click({ timeout: 30_000 });
    const answer = async (page: Page, text: string) => {
      await page.getByLabel('Your answer').fill(text);
      await press(page, 'Send');
    };

    await press(screen, 'Start');
    for (const page of phones) await press(page, 'Got it');
    await press(screen, 'Skip');
    await expect(screen.getByTestId('prompt')).toContainText('A prompt of our own');
    await answer(ana, 'apple');
    await answer(ben, 'banana');
    await answer(cleo, 'cherry');
    await press(ana, 'banana');
    await press(ben, 'cherry');
    await press(cleo, 'banana');
    // Everyone voted, so the results follow by themselves. "Skip" now could overtake a vote.
    await expect(ben.getByText('You got 200 points.')).toBeVisible({ timeout: 60_000 });
    // The tablet's own screen follows the same game.
    // Paused, so that the next round does not start while Android reads the screen.
    await press(screen, 'Pause');
    await shows('banana');
  } finally {
    adb('shell', 'run-as', APP, 'rm', 'files/prompts.json');
  }
});

test('the game goes on when Android ends the engine’s process', async () => {
  const engines = () =>
    adb('shell', 'ps', '-A', '-o', 'PID,NAME')
      .toString()
      .split('\n')
      .filter((line) => line.includes('js_sandboxed_process'))
      .map((line) => line.trim().split(/\s+/)[0]!);
  const api = Number(adb('shell', 'getprop', 'ro.build.version.sdk').toString());

  const screen = await sharedScreen();
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    phones.push(await phone());
    await join(phones.at(-1)!, name);
  }
  // Images before Android 14 have an old WebView, so the app uses the engine built into it.
  test.skip(api < 34 && engines().length === 0, 'This engine runs inside the app');
  const [ana, ben, cleo] = phones as [Page, Page, Page];
  const press = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 30_000 });
  const answer = async (page: Page, text: string) => {
    await page.getByLabel('Your answer').fill(text);
    await press(page, 'Send');
  };
  const vote = async () => {
    await press(ana, 'banana');
    await press(ben, 'cherry');
    await press(cleo, 'banana');
    // Everyone voted, so the results follow by themselves. "Skip" now could overtake a vote.
    await expect(ben.getByText('You got 200 points.')).toBeVisible({ timeout: 60_000 });
  };

  await press(screen, 'Start');
  for (const page of phones) await press(page, 'Got it');
  await press(screen, 'Skip');
  await answer(ana, 'apple');
  await answer(ben, 'banana');
  await answer(cleo, 'cherry');
  await vote();
  await press(screen, 'Skip');

  await expect(screen.getByText('Round 2 of')).toBeVisible({ timeout: 30_000 });
  await press(screen, 'Skip');
  await answer(ana, 'apple');
  await expect(screen.getByTestId('done')).toHaveAccessibleName('1 of 3 done');

  const [engine] = engines();
  expect(engine, 'a process for the engine').toBeDefined();
  adb('shell', 'kill', '-9', engine!);
  await expect
    .poll(() => adb('logcat', '-d', '-s', 'CouchChaos:I').toString(), { timeout: 60_000 })
    .toContain('The game goes on in a new');
  expect(engines()).not.toContain(engine);

  // Ana's answer and everyone's points are still there, and nobody has to join again.
  await expect(screen.getByTestId('done')).toHaveAccessibleName('1 of 3 done');
  await answer(ben, 'banana');
  await answer(cleo, 'cherry');
  await vote();
  await expect(ben.getByTestId('score')).toHaveText('Your score: 400');
});

test('the game goes on while the app is in the background', async () => {
  const ana = await phone();
  await join(ana, 'Ana');
  await expect(ana.getByText('You’re in!')).toBeVisible();

  adb('shell', 'input', 'keyevent', 'HOME');
  await sleep(45_000);
  await ana.reload();
  await expect(ana.getByText('You’re in!')).toBeVisible();
  await join(await phone(), 'Ben');

  open();
  await expect(players(await sharedScreen())).toHaveText(['Ana', 'Ben']);
});

test('closing asks first when players have joined', async () => {
  const ana = await phone();
  await join(ana, 'Ana');
  await expect(ana.getByText('You’re in!')).toBeVisible();

  back();
  await shows('Close Couch Chaos?');
  tap('Keep open');
  // The dialog takes a moment to leave, and would swallow the next "back".
  await hides('Close Couch Chaos?');
  expect(await appAnswers()).toBe(true);

  back();
  await shows('Close Couch Chaos?');
  tap('Close');
  await expect.poll(appAnswers).toBe(false);
});

test('closing an empty game does not ask', async () => {
  // Give the shared screen a moment to appear before going back.
  await sleep(3000);
  back();
  await expect.poll(appAnswers).toBe(false);
});

/** The packages in the APK, with a marked phone page and a later version. */
function newRelease(title: string, sign = keys): string {
  const sources = mkdtempSync(path(tmpdir(), 'packages-'));
  cpSync('dist-packages', sources, { recursive: true });
  // A game that was never in the app.
  cpSync('dist-test-packages', sources, { recursive: true });
  const page = path(sources, 'content/web/index.html');
  writeFileSync(
    page,
    readFileSync(page, 'utf8').replace(/<title>.*<\/title>/, `<title>${title}</title>`),
  );
  let issued = 0;
  for (const id of ['content', 'bad-answers', 'tap-first']) {
    const file = path(sources, id, 'manifest.json');
    const manifest = JSON.parse(readFileSync(file, 'utf8')) as { version: number };
    issued = manifest.version += 1000;
    writeFileSync(file, JSON.stringify(manifest));
  }
  const out = mkdtempSync(path(tmpdir(), 'release-'));
  publish(sources, out, issued, sign);
  return out;
}

const phonePage = async () => {
  try {
    return await (await fetch(`${PHONE_URL}/`, { signal: AbortSignal.timeout(2000) })).text();
  } catch {
    return '';
  }
};

const restart = async () => {
  adb('shell', 'am', 'force-stop', APP);
  adb('logcat', '-c');
  asked = [];
  open();
  await expect.poll(appAnswers, { timeout: 60_000 }).toBe(true);
};

const log = () => adb('logcat', '-d', '-s', 'CouchChaos:I').toString();

test('updates itself, keeps the update offline and refuses what is not ours', async () => {
  try {
    // Signed with another key: asked for, and refused.
    release = newRelease(
      'Not ours',
      generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: { type: 'spki', format: 'pem' },
        privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      }),
    );
    await restart();
    await expect.poll(log, { timeout: 60_000 }).toContain('Looked for updates: FAILED');
    expect(await phonePage()).not.toContain('Not ours');

    release = newRelease('Updated from outside');
    await restart();
    await expect.poll(log, { timeout: 90_000 }).toContain('Looked for updates: UPDATED');
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('Updated from outside');
    // A new game is downloaded from the lobby.
    let screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    await screen.getByRole('button', { name: /^Download Tap First/ }).click({ timeout: 30_000 });
    await expect
      .poll(log, { timeout: 90_000 })
      .toMatch(/Looked for updates: UPDATED[\s\S]*Looked for updates: UPDATED/);
    // The new game appears in the list, which stays open.
    await expect(screen.getByRole('button', { name: 'Tap First', exact: true })).toBeVisible({
      timeout: 30_000,
    });

    // Without its source, the app keeps what it downloaded and asks for nothing that day.
    release = null;
    await restart();
    await expect.poll(log, { timeout: 60_000 }).toContain('Looked for updates: NOT_DUE');
    expect(await phonePage()).toContain('Updated from outside');
    expect(asked).toEqual([]);

    // The downloaded game is played without any source.
    screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    await screen.getByRole('button', { name: 'Tap First', exact: true }).click({ timeout: 30_000 });
    await screen.getByRole('button', { name: 'Save' }).click();
    const phones: Page[] = [];
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      phones.push(await phone());
      await join(phones.at(-1)!, name);
    }
    await screen.getByRole('button', { name: 'Start' }).click({ timeout: 30_000 });
    await expect(screen.getByTestId('word')).toHaveText('Now!', { timeout: 30_000 });
    await phones[1]!.getByRole('button', { name: 'Now!' }).click({ timeout: 30_000 });
    await expect(phones[1]!.getByTestId('score')).toHaveText('Your score: 1', { timeout: 30_000 });
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

/**
 * How often the app that runs now has loaded its screen. Only its own lines are read, because an
 * old emulator does not always clear the log of the app before it.
 */
const loads = () => {
  const running = adb('shell', 'pidof', APP).toString().trim();
  const own = adb('logcat', '-d', `--pid=${running}`, '-s', 'CouchChaos:I').toString();
  return own.split('Loading the screen').length - 1;
};

/**
 * Runs a line of script in the tablet's own page, through the debugger that test builds open.
 * Android cannot always tell what an old WebView shows after its page has changed, but the page
 * itself can.
 */
async function onTablet(expression: string): Promise<unknown> {
  const running = adb('shell', 'pidof', APP).toString().trim();
  adb('forward', 'tcp:18322', `localabstract:webview_devtools_remote_${running}`);
  const pages = (await (await fetch('http://127.0.0.1:18322/json')).json()) as {
    url: string;
    webSocketDebuggerUrl: string;
  }[];
  const page = pages.find(({ url }) => url.includes('/screen.html'));
  if (!page) return undefined;
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  try {
    return await new Promise((resolve, reject) => {
      socket.on('error', reject);
      socket.on('open', () =>
        socket.send(
          JSON.stringify({
            id: 1,
            method: 'Runtime.evaluate',
            params: { expression, returnByValue: true },
          }),
        ),
      );
      socket.on('message', (data) => {
        const answer = JSON.parse(String(data)) as {
          id?: number;
          result?: { result: { value?: unknown } };
        };
        if (answer.id === 1) resolve(answer.result?.result.value);
      });
    });
  } finally {
    socket.close();
  }
}

/** The text of the tablet's open card, and whether its page is still the one that was marked. */
const tabletCard = () =>
  onTablet(
    `(window.stayed ? 'same page: ' : 'loaded again: ') +
      (document.querySelector('dialog[open]') || {}).innerText`,
  );

test('games come and go without the screen loading again', async () => {
  test.setTimeout(6 * 60_000);
  try {
    release = newRelease('Staying put');
    await restart();
    await expect.poll(log, { timeout: 90_000 }).toContain('Looked for updates: UPDATED');
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('Staying put');
    // Newer pages than the app came with: for those the screen is loaded again, once.
    await expect.poll(loads, { timeout: 60_000 }).toBe(2);

    // The tablet's own screen, with its list of games open.
    await shows('Bad Answers Only');
    let button: string[] | null = null;
    await expect
      .poll(() => (button = middleOf(onScreen(), 'Bad Answers Only')), { timeout: 30_000 })
      .not.toBeNull();
    adb('shell', 'input', 'tap', ...button!);
    await expect.poll(tabletCard, { timeout: 30_000 }).toContain('Choose a game');
    await onTablet('window.stayed = true');

    // Another screen of the host device asks, and the tablet's follows without loading.
    const screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    const list = screen.getByRole('dialog');
    await list.getByRole('button', { name: /^Download Tap First/ }).click({ timeout: 30_000 });
    await expect(list.getByRole('button', { name: 'Tap First', exact: true })).toBeVisible({
      timeout: 90_000,
    });
    await list.getByRole('button', { name: 'Remove Tap First' }).click({ timeout: 30_000 });
    await expect(list.getByRole('button', { name: 'Tap First', exact: true })).toHaveCount(0, {
      timeout: 60_000,
    });

    // From three games to none, all at once.
    await list.getByRole('button', { name: 'Remove all' }).click({ timeout: 30_000 });
    await list.getByRole('button', { name: 'Yes, remove all' }).click();
    await expect.poll(tabletCard, { timeout: 30_000 }).toContain('No game installed yet');
    expect(await tabletCard()).toMatch(/^same page: [\s\S]*Choose a game/);
    expect(loads()).toBe(2);
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

test('a download can be cancelled, and started again', async () => {
  test.setTimeout(5 * 60_000);
  try {
    release = newRelease('To cancel');
    await restart();
    await expect.poll(log, { timeout: 90_000 }).toContain('Looked for updates: UPDATED');
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('To cancel');
    const screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    stall = true;
    const get = screen.getByRole('button', { name: /^Download Tap First/ });
    await get.click({ timeout: 30_000 });
    await expect(screen.getByRole('progressbar', { name: 'Tap First' })).toBeVisible({
      timeout: 60_000,
    });
    // The app is now waiting for the rest of the game. How much of the first half the bar shows
    // depends on how fast it arrived.
    await expect.poll(() => asked.filter((url) => /tap-first-\d+\.pack/.test(url)).length).toBe(1);
    // Long before the read would time out by itself.
    await screen.getByRole('button', { name: 'Cancel download' }).click();
    await expect.poll(log, { timeout: 20_000 }).toContain('Looked for updates: CANCELLED');
    await expect(screen.getByRole('status')).toHaveText('Download cancelled.');
    await expect(screen.getByRole('progressbar')).toHaveCount(0);

    stall = false;
    await get.click({ timeout: 30_000 });
    await expect(screen.getByRole('button', { name: 'Tap First', exact: true })).toBeVisible({
      timeout: 90_000,
    });
  } finally {
    stall = false;
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

test('the tablet’s screen comes back if it was loading while the games changed', async () => {
  test.setTimeout(5 * 60_000);
  const lobby = () => onTablet('!window.armed && !!document.querySelector("[data-testid=game]")');
  try {
    release = newRelease('Back again');
    await restart();
    await expect.poll(log, { timeout: 90_000 }).toContain('Looked for updates: UPDATED');
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('Back again');
    await expect.poll(loads, { timeout: 60_000 }).toBe(2);
    await expect.poll(lobby, { timeout: 60_000 }).toBe(true);
    // The tablet's page loads itself again the moment the server is away, which it is for a
    // moment while it takes in a game.
    await onTablet(`window.armed = setInterval(() => fetch('/', { cache: 'no-store' }).catch(() => {
      clearInterval(window.armed);
      location.reload();
    }), 30)`);

    const screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    await screen.getByRole('button', { name: /^Download Tap First/ }).click({ timeout: 30_000 });
    await expect(screen.getByRole('button', { name: 'Tap First', exact: true })).toBeVisible({
      timeout: 90_000,
    });
    await expect.poll(lobby, { timeout: 30_000 }).toBe(true);
    // Otherwise the moment was missed, and nothing has been shown.
    expect(log()).toContain('The screen did not load');
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

test('the parade passes on the tablet without freezing it', async ({ browserName }, info) => {
  void browserName;
  test.setTimeout(5 * 60_000);
  try {
    release = newRelease('With a parade');
    await restart();
    await expect.poll(log, { timeout: 90_000 }).toContain('Looked for updates: UPDATED');
    // The app serves the new pages only after it has switched to them.
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('With a parade');
    const screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    await screen
      .getByRole('button', { name: /^Download I Saw Everything/ })
      .click({ timeout: 30_000 });
    await screen
      .getByRole('button', { name: 'I Saw Everything', exact: true })
      .click({ timeout: 90_000 });
    await screen.getByRole('button', { name: 'Save' }).click();
    const phones: Page[] = [];
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      phones.push(await phone());
      await join(phones.at(-1)!, name);
    }
    await screen.getByRole('button', { name: 'Start' }).click({ timeout: 30_000 });
    for (const page of phones) {
      await page.getByRole('button', { name: 'Got it' }).click({ timeout: 30_000 });
    }
    // The tablet's own screen draws the same parade as this one.
    await expect(screen.getByTestId('parade')).toHaveAttribute('data-walkers', '6', {
      timeout: 30_000,
    });
    await sleep(5000);
    await info.attach('parade', {
      body: adb('exec-out', 'screencap', '-p'),
      contentType: 'image/png',
    });
    await expect(screen.getByTestId('prompt')).toBeVisible({ timeout: 30_000 });
    await screen.getByRole('button', { name: 'Pause', exact: true }).click({ timeout: 30_000 });
    // It still draws, and Android did not report it as stuck.
    await shows('Question 1 of 3');
    expect(adb('logcat', '-d').toString()).not.toContain(`ANR in ${APP}`);
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

test('an update from an app with games fetches them, and every game can go', async () => {
  test.setTimeout(8 * 60_000);
  const first = ['Bad Answers Only', 'Suspiciously True', 'That’s Not a Horse'];
  try {
    release = newRelease('Without games');
    adb('shell', 'am', 'force-stop', APP);
    // As the app before left it: nothing downloaded, and now installed over itself.
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
    adb('install', '-r', 'couch-chaos.apk');
    await restart();
    await expect.poll(log, { timeout: 120_000 }).toContain('Looked for updates: UPDATED');
    await expect.poll(phonePage, { timeout: 60_000 }).toContain('Without games');
    const screen = await sharedScreen();
    await screen.getByTestId('game').click({ timeout: 30_000 });
    // In the list only: the button behind it names the chosen game too.
    const list = screen.getByRole('dialog');
    for (const name of first) {
      await expect(list.getByRole('button', { name, exact: true })).toBeVisible({
        timeout: 60_000,
      });
    }

    for (const name of first) {
      await screen.getByRole('button', { name: `Remove ${name}` }).click({ timeout: 60_000 });
      // The button says "Removing…" at once, so the game itself is waited for.
      await expect(list.getByRole('button', { name, exact: true })).toHaveCount(0, {
        timeout: 60_000,
      });
    }
    // Removed games stay removed, and nobody is asked to join a host without one.
    await restart();
    const empty = await sharedScreen();
    await expect(empty.getByTestId('no-game')).toBeVisible({ timeout: 30_000 });
    await expect(empty.getByTestId('join-url')).toHaveCount(0);

    await empty.getByTestId('game').click({ timeout: 30_000 });
    // Offered from the list that was kept. A press on "Check for game updates" just before would
    // still be running, and this one would be ignored.
    await empty.getByRole('button', { name: /^Download all/ }).click({ timeout: 60_000 });
    const all = empty.getByRole('dialog');
    await expect(all.getByRole('button', { name: 'Tap First', exact: true })).toBeVisible({
      timeout: 180_000,
    });
    for (const name of first) {
      await expect(all.getByRole('button', { name, exact: true })).toBeVisible();
    }
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
  }
});

const installedBuild = () =>
  Number(/versionCode=(\d+)/.exec(adb('shell', 'dumpsys', 'package', APP).toString())![1]);

test('installs its own next version from the lobby', async () => {
  // Built only for the emulator runs that test this.
  test.skip(!existsSync('couch-chaos-next.apk'), 'No next version was built');
  test.setTimeout(6 * 60_000);
  const before = installedBuild();
  const api = Number(adb('shell', 'getprop', 'ro.build.version.sdk').toString());
  // What a host allows once, the first time.
  adb('shell', 'appops', 'set', APP, 'REQUEST_INSTALL_PACKAGES', 'allow');
  const source = newRelease('Updated from outside');
  publishApp('android', before + 1, { android: 'couch-chaos-next.apk' }, source, keys);
  release = source;
  try {
    await restart();
    // The app restarts its server once it has the new pages.
    await expect.poll(phonePage, { timeout: 90_000 }).toContain('Updated from outside');
    const screen = await sharedScreen();
    await screen.getByRole('button', { name: /^Settings/ }).click({ timeout: 30_000 });
    // The app's own check finds the newer app, if the one at the start has not already.
    await screen.getByRole('button', { name: 'Check for app updates' }).click({ timeout: 30_000 });
    // One thing at a time: a press while it is still looking would be ignored.
    await expect.poll(log, { timeout: 60_000 }).toContain('Looked for a newer app: UPDATED');
    await screen.getByRole('button', { name: /^Update the app/ }).click({ timeout: 90_000 });
    // Android asks first on versions before 12, and on later ones if the app was updated
    // moments before, as happens when this test is repeated.
    await expect
      .poll(
        () => {
          const shown = onScreen();
          const confirm = shown.includes('packageinstaller')
            ? middleOf(shown, ':id/button1"')
            : null;
          if (confirm) adb('shell', 'input', 'tap', ...confirm);
          return installedBuild();
        },
        { timeout: 120_000 },
      )
      .toBe(before + 1)
      .catch((error: unknown) => {
        // What was on screen and what Android said, for a run that cannot be opened.
        const texts = [...onScreen().matchAll(/(?:text|resource-id|package)="([^"]+)"/g)];
        const said = adb('logcat', '-d')
          .toString()
          .split('\n')
          .filter((line) =>
            /PackageInstaller|packageinstaller|InstallStart|CouchChaos|BAL_|Background activity/.test(
              line,
            ),
          );
        console.log(
          `::notice title=Not installed, API ${api}::` +
            [...new Set(texts.map((match) => match[1]))].join(' | ') +
            '%0A' +
            said.slice(-30).join('%0A'),
        );
        throw error;
      });

    release = null;
    // A host sees the app close and taps its icon, seconds later at the soonest. One such tap
    // has to be enough. A start made the instant the install is done can be lost by Android.
    await sleep(5000);
    adb('shell', 'monkey', '-p', APP, '-c', 'android.intent.category.LAUNCHER', '1');
    await expect.poll(appAnswers, { timeout: 60_000 }).toBe(true);
    // What was downloaded before is still there.
    expect(await phonePage()).toContain('Updated from outside');
  } finally {
    release = null;
    adb('shell', 'am', 'force-stop', APP);
    adb('shell', 'run-as', APP, 'rm', '-rf', 'files/packages');
    // Back to the version under test, for whatever runs after this.
    if (installedBuild() !== before) adb('install', '-r', '-d', 'couch-chaos.apk');
  }
});

test('stays up for a long evening', async () => {
  const minutes = Number(process.env.SOAK_MINUTES ?? 0);
  test.skip(minutes === 0, 'Only when SOAK_MINUTES is set');
  test.setTimeout((minutes + 5) * 60_000);

  const screen = await sharedScreen();
  const phones: Page[] = [];
  for (let number = 1; number <= 8; number += 1) {
    phones.push(await phone());
    await join(phones.at(-1)!, `P${number}`);
  }
  const names = phones.map((_, index) => `P${index + 1}`);
  for (let minute = 1; minute <= minutes; minute += 1) {
    await sleep(60_000);
    await phones[minute % phones.length]!.reload();
    await expect(players(screen)).toHaveText(names);
  }
  console.log(
    adb('shell', 'dumpsys', 'meminfo', APP).toString().split('\n').slice(0, 25).join('\n'),
  );
});

/** The most the host ever has to hold and save: a full drawing from each of eight players. */
test('eight full drawings reach the host, and the game stays quick', async () => {
  adb('shell', 'am', 'force-stop', APP);
  open();
  await expect.poll(appAnswers, { timeout: 60_000 }).toBe(true);

  const screen = await sharedScreen();
  const press = (page: Page, name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 30_000 });
  const choose = async (game: string) => {
    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: game, exact: true }).click();
    await screen.getByRole('button', { name: 'Save' }).click();
  };
  await choose('That’s Not a Horse');
  await expect(screen.getByLabel('Drawings each')).toBeVisible({ timeout: 30_000 });

  const phones: Page[] = [];
  for (let number = 1; number <= 8; number += 1) {
    phones.push(await phone());
    await join(phones.at(-1)!, `P${number}`);
  }
  await press(screen, 'Start');
  await press(screen, 'Skip');

  for (const page of phones) {
    const pad = page.getByRole('img', { name: 'Drawing pad' });
    // What to draw comes first; the pad follows the choice.
    await page.locator('.choices button').first().click({ timeout: 30_000 });
    await pad.click({ timeout: 30_000 });
    // Fills the phone's own copy, which it sends to the host in parts after a reload.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('couch-chaos.drawing')))
      .toContain('\n.');
    await page.evaluate(() => {
      const key = 'couch-chaos.drawing';
      localStorage.setItem(key, localStorage.getItem(key)! + 'gAgA'.repeat(5900));
    });
    await page.reload();
    await expect(pad).toBeVisible({ timeout: 30_000 });
  }
  const before = Date.now();
  for (const page of phones) await press(page, 'Done');
  await expect(screen.getByRole('img', { name: /^A drawing by / })).toBeVisible({
    timeout: 60_000,
  });
  console.log(
    `::notice title=Eight full drawings::${Date.now() - before} ms for eight phones to press Done and the first drawing to show`,
  );

  // Back to how the other tests expect the app.
  await screen.getByRole('button', { name: 'Settings' }).click();
  await press(screen, 'End game');
  await press(screen, 'Press again to end the game');
  await choose('Bad Answers Only');
});
