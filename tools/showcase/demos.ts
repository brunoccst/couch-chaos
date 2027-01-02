/**
 * Films the videos with sound for docs/demos, which docs/index.html plays. Run with
 * `npm run showcase -- demos` after `npm run build`. Needs ffmpeg.
 */
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { WebSocket } from 'ws';
import { FIRST_GAMES } from '../../packages/packs/src/index.ts';
import { librarian } from '../../apps/desktop/src/librarian.ts';
import { openGame } from '../../apps/desktop/src/shell.ts';
import { expect, join, test } from '../../tests/e2e/fixtures.ts';
import { newInstall } from '../../tests/new-install.ts';
import { appWithGames } from '../../tests/with-games.ts';
import { GAMES } from '../build-packages/games.ts';
import { publishApp } from '../publish-updates/publish.ts';
import { Film, listen } from './film.ts';
import { wait } from './reel.ts';
import { showTaps } from './taps.ts';

const media = fileURLToPath(new URL('../../docs/demos', import.meta.url));
mkdirSync(media, { recursive: true });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

/** The shared screen, at the size it is filmed, with its sound being recorded. */
async function shared(screen: Page): Promise<void> {
  await listen(screen.context());
  await showTaps(screen.context());
  await screen.setViewportSize({ width: 1280, height: 800 });
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();
}

/** A phone that rings where it is tapped. */
async function phoneWithTaps(openPhone: () => Promise<Page>): Promise<Page> {
  const page = await openPhone();
  await showTaps(page.context());
  await page.reload();
  return page;
}

test('play-a-round', async ({ screen, openPhone }) => {
  await shared(screen);

  const others: Page[] = [];
  for (const name of ['Ben', 'Cleo']) {
    const page = await phoneWithTaps(openPhone);
    await join(page, name);
    others.push(page);
  }
  const ana = await phoneWithTaps(openPhone);
  const all = [ana, ...others];

  const film = new Film(screen, ana);
  await film.start();
  await wait(2500);
  await ana.getByRole('textbox').pressSequentially('Ana', { delay: 200 });
  await press(ana, 'Join');
  await wait(2500);
  await press(screen, 'Start');
  await wait(4000);
  for (const page of all) {
    await press(page, 'Got it');
    await wait(300);
  }
  await press(screen, 'Skip');
  await expect(ana.getByLabel('Your answer')).toBeVisible();
  await wait(2500);
  const answers = [
    'We are now flying mostly by vibes',
    'Has anyone seen the left wing?',
    'I learned this from a video',
  ];
  await ana.getByLabel('Your answer').pressSequentially(answers[0]!, { delay: 60 });
  await press(ana, 'Send');
  for (const [i, page] of others.entries()) {
    await wait(900);
    await page.getByLabel('Your answer').fill(answers[i + 1]!);
    await press(page, 'Send');
  }
  await expect(ana.locator('.choices button').first()).toBeVisible();
  await wait(4000);
  await press(ana, answers[1]!);
  await wait(900);
  await press(others[0]!, answers[2]!);
  await wait(900);
  await press(others[1]!, answers[1]!);
  await expect(screen.getByTestId('cards')).toContainText('Winner', { timeout: 40_000 });
  await wait(6000);
  console.log(await film.save(`${media}/play-a-round`));
});

test('join', async ({ screen, openPhone }) => {
  await shared(screen);
  const ben = await phoneWithTaps(openPhone);
  const cleo = await phoneWithTaps(openPhone);
  const phone = await phoneWithTaps(openPhone);

  const film = new Film(screen, phone);
  await film.start();
  await wait(2500);
  await join(ben, 'Ben');
  await wait(1500);
  await join(cleo, 'Cleo');
  await wait(2000);
  // A name that is already at the table, so the phone offers another.
  await phone.getByRole('textbox').pressSequentially('Ben', { delay: 250 });
  await wait(500);
  await press(phone, 'Join');
  await wait(2500);
  await press(phone, 'Join as “Ben 2”');
  await expect(phone.getByText('You’re in!')).toBeVisible();
  await wait(3500);
  console.log(await film.save(`${media}/join`));
});

test('reconnect', async ({ screen, openPhone }) => {
  await shared(screen);
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const page = await phoneWithTaps(openPhone);
    await join(page, name);
    await expect(page.getByText('You’re in!')).toBeVisible();
    phones.push(page);
  }
  const ana = phones[0]!;
  const address = ana.url();
  // Leaving the page drops the connection, as a locked phone does. A dark picture stands for it.
  const lock = async () => {
    await ana.goto('about:blank');
    await ana.evaluate(() => {
      document.body.style.background = '#000';
    });
  };

  const film = new Film(screen, ana);
  await film.start();
  await wait(2500);
  await lock();
  await wait(4000);
  await ana.goto(address);
  await expect(ana.getByText('You’re in!')).toBeVisible();
  await wait(3500);

  // The same again, but the phone has forgotten who it was, like a different phone would.
  await ana.evaluate(() => localStorage.clear());
  await lock();
  await wait(2500);
  await ana.goto(address);
  await wait(1500);
  await ana.getByRole('textbox').pressSequentially('Ana', { delay: 250 });
  await press(ana, 'Join');
  await wait(2500);
  await press(ana, 'That’s me');
  await expect(ana.getByText('You’re in!')).toBeVisible();
  await wait(3500);
  console.log(await film.save(`${media}/reconnect`));
});

/** Seats these players, each on a phone of their own. */
async function seat(openPhone: () => Promise<Page>, names: string[]): Promise<Page[]> {
  const phones: Page[] = [];
  for (const name of names) {
    const page = await phoneWithTaps(openPhone);
    await join(page, name);
    await expect(page.getByText('You’re in!')).toBeVisible();
    phones.push(page);
  }
  return phones;
}

/** Each step, followed by a pause to see what it did. */
async function steps(...actions: (() => Promise<unknown>)[]): Promise<void> {
  await wait(2000);
  for (const action of actions) {
    await action();
    await wait(1800);
  }
}

test('bot-players', async ({ screen, openPhone }) => {
  await shared(screen);
  const [ana] = await seat(openPhone, ['Ana']);

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    // One person fills the table from the shared screen and from the remote.
    () => press(screen, 'Add bot'),
    () => press(screen, 'Add bot'),
    () => ana!.getByRole('button', { name: /Add bot/ }).click(),
    () => press(screen, 'Remove Bot Zipper'),
    () => press(screen, 'Add bot'),
    () => press(screen, 'Start'),
    () => press(ana!, 'Got it'),
    async () => {
      await press(screen, 'Skip');
      await ana!.getByLabel('Your answer').fill('I learned this from a video');
      await press(ana!, 'Send');
    },
    async () => {
      // The bots answer one after another, and then everyone votes.
      const vote = ana!.locator('.choices button:enabled').first();
      await vote.click({ timeout: 20_000 });
    },
  );
  // Until every card has been turned over.
  await wait(14_000);
  console.log(await film.save(`${media}/bot-players`));
});

test('bot-drawings', async ({ screen, openPhone }) => {
  await shared(screen);
  const [ana] = await seat(openPhone, ['Ana']);
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'That’s Not a Horse', exact: true }).click();
  await press(screen, 'Save');
  for (let i = 0; i < 3; i += 1) await press(screen, 'Add bot');

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => press(screen, 'Start'),
    () => press(ana!, 'Got it'),
    async () => {
      await press(screen, 'Skip');
      // Ana draws nothing this time, so that the bots' drawings are shown.
      await ana!.locator('.choices button').first().click();
      await press(ana!, 'Done');
    },
    async () => {
      await ana!.getByLabel('Your title').fill('a slow parcel delivery', { timeout: 20_000 });
      await press(ana!, 'Send');
    },
    async () => {
      await ana!.locator('.choices button:enabled').first().click({ timeout: 20_000 });
    },
  );
  // Until every card has been turned over.
  await wait(12_000);
  console.log(await film.save(`${media}/bot-drawings`));
});

test.describe(() => {
  test.use({ laterGame: 'that-wasnt-me' });

  test('bot-answers', async ({ screen, openPhone }) => {
    await shared(screen);
    const [ana] = await seat(openPhone, ['Ana']);
    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: 'That Wasn’t Me', exact: true }).click();
    await press(screen, 'Save');
    for (let i = 0; i < 3; i += 1) await press(screen, 'Add bot');

    const film = new Film(screen, ana!);
    await film.start();
    await steps(
      () => press(screen, 'Start'),
      () => press(ana!, 'Got it'),
      async () => {
        // Ana's phone names a bot to sound like, with its character.
        await wait(3000);
        await ana!.getByLabel('Your true answer').fill('a second helping of soup');
        await press(ana!, 'Send');
      },
      async () => {
        const picks = ana!.locator('.choices select');
        await picks.first().waitFor({ timeout: 20_000 });
        for (let i = 0; i < (await picks.count()); i += 1) {
          await picks.nth(i).selectOption({ index: 1 });
        }
        await press(ana!, 'Done');
      },
    );
    // Until every answer has been unmasked.
    await wait(19_000);
    console.log(await film.save(`${media}/bot-answers`));
  });
});

test.describe(() => {
  test.use({ laterGame: 'nobody-leaves-the-attic' });

  test('bot-story', async ({ screen, openPhone }) => {
    await shared(screen);
    const [ana] = await seat(openPhone, ['Ana']);
    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: 'Nobody Leaves the Attic', exact: true }).click();
    await press(screen, 'Save');
    for (let i = 0; i < 3; i += 1) await press(screen, 'Add bot');

    const film = new Film(screen, ana!);
    await film.start();
    await steps(
      () => press(screen, 'Start'),
      () => press(ana!, 'Got it'),
      async () => {
        await ana!.getByLabel('Your line').fill('The attic door locked behind us.');
        await press(ana!, 'Send');
      },
      async () => {
        await ana!.locator('.choices button:enabled').first().click({ timeout: 20_000 });
      },
    );
    // The result, somebody being caught, and the next chapter with a ghost's word.
    await wait(8000);
    const target = ana!.locator('.choices button:enabled');
    if ((await target.count()) > 0) await target.first().click();
    // Ana writes with the ghost's word too, and the bots quote it.
    const must = ana!.getByText('Your line must use:');
    await must.waitFor({ timeout: 40_000 });
    const word = (await must.textContent())!.split(': ')[1]!;
    await wait(2000);
    await ana!.getByLabel('Your line').fill(`The ${word} was here before us.`);
    await press(ana!, 'Send');
    await wait(8000);
    console.log(await film.save(`${media}/bot-story`));
  });
});

test.describe(() => {
  test.use({ laterGame: 'couch-court' });

  test('bot-court', async ({ screen, openPhone }) => {
    await shared(screen);
    const [ana] = await seat(openPhone, ['Ana']);
    await screen.getByTestId('game').click();
    await screen.getByRole('button', { name: 'Couch Court', exact: true }).click();
    await press(screen, 'Save');
    for (let i = 0; i < 3; i += 1) await press(screen, 'Add bot');

    const film = new Film(screen, ana!);
    await film.start();
    await steps(
      () => press(screen, 'Start'),
      () => press(ana!, 'Got it'),
    );
    // Ana is a lawyer or in the jury, as the draw has it.
    const object = ana!.getByLabel('An object found at the scene');
    const rest = ana!.getByRole('button', { name: 'I rest my case', exact: true });
    const vote = ana!.locator('.choices button:enabled');
    const verdict = screen.getByTestId('verdict');
    await expect(object.or(ana!.getByText('Get ready, you speak soon.'))).toBeVisible();
    if (await object.isVisible()) {
      await wait(2000);
      await object.fill('a suspicious teaspoon');
      await press(ana!, 'Send');
    }
    const until = Date.now() + 90_000;
    while (!(await verdict.isVisible()) && Date.now() < until) {
      if (await rest.isVisible()) {
        // Ana presents their objects, one at a time, and rests.
        for (let i = 0; i < 3; i += 1) {
          await wait(2500);
          await vote.first().click();
        }
        await wait(2500);
        await rest.click();
      }
      const jury = ana!.getByText('Jury, who argued better? Vote on your phone.');
      if ((await jury.first().isVisible()) && (await vote.count()) > 0) {
        await wait(1500);
        await vote.first().click();
      }
      await wait(500);
    }
    await wait(9000);
    console.log(await film.save(`${media}/bot-court`));
  });
});

test('bot-lies', async ({ screen, openPhone }) => {
  await shared(screen);
  const [ana] = await seat(openPhone, ['Ana']);
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Suspiciously True', exact: true }).click();
  await press(screen, 'Save');
  for (let i = 0; i < 3; i += 1) await press(screen, 'Add bot');

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => press(screen, 'Start'),
    () => press(ana!, 'Got it'),
  );
  // Ana or a bot picks the topic, as the draw has it.
  const lie = ana!.getByLabel('Your lie');
  const topic = ana!.locator('.choices button:enabled').first();
  await expect(lie.or(topic)).toBeVisible({ timeout: 20_000 });
  if (!(await lie.isVisible())) {
    await wait(1500);
    await topic.click();
  }
  await lie.fill('penguins', { timeout: 20_000 });
  await press(ana!, 'Send');
  await ana!.locator('.choices button:enabled').first().click({ timeout: 20_000 });
  // Until the cards have been turned over.
  await wait(26_000);
  console.log(await film.save(`${media}/bot-lies`));
});

test('choose-game', async ({ screen, openPhone }) => {
  await shared(screen);
  // Ana joins first and holds the remote, so their phone shows the choice too.
  const [ana] = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const pick = (name: string) => () => press(screen, name);
  const open = () => screen.getByTestId('game').click();

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    open,
    pick('Suspiciously True'),
    pick('Save'),
    open,
    pick('That’s Not a Horse'),
    pick('Save'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/choose-game`));
});

test('filter-games', async ({ game, screen, openPhone }) => {
  // The three games of the test install, and the rest as games still to be downloaded.
  game.host.setLibrary({
    auto: true,
    state: 'idle',
    appCheck: 'idle',
    available: Object.entries(GAMES)
      .filter(([id]) => !FIRST_GAMES.includes(id))
      .map(([id, { names }]) => ({ id, names, size: 550_000, needsNewApp: false })),
  });
  await shared(screen);
  const [ana] = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const word = (page: Page, name: string) => () =>
    page
      .getByRole('dialog')
      .getByRole('button', { name: new RegExp(`^${name} \\d+$`) })
      .click();

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => screen.getByTestId('game').click(),
    word(screen, 'Drawing'),
    () => still(screen, 'filter-drawing'),
    word(screen, 'Drawing'),
    word(screen, 'Talking'),
    word(screen, 'Bluffing'),
    () => still(screen, 'filter-talking-bluffing'),
    word(screen, 'All games'),
    () => screen.locator('dialog [data-back]').click(),
    // The first player's phone has the same words.
    () => ana!.getByTestId('remote-game').click(),
    word(ana!, 'Drawing'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/filter-games`));
});

test('lobby-settings', async ({ screen, openPhone }) => {
  await shared(screen);
  const [, , , dan] = await seat(openPhone, ['Ana', 'Ben', 'Cleo', 'Dan']);
  const save = () => screen.locator('dialog .save').click();
  const tile = (name: string, button: string) => () =>
    screen
      .locator('dialog li')
      .filter({ has: screen.getByText(name, { exact: true }) })
      .getByRole('button', { name: button, exact: true })
      .click();

  const film = new Film(screen, dan!);
  await film.start();
  await steps(
    () => screen.getByLabel('Rounds').selectOption('3'),
    () => press(screen, 'Settings'),
    () => screen.getByLabel('Calm animations').check(),
    () => screen.locator('dialog select').selectOption('de'),
    save,
    // Each phone has a language of its own.
    () => dan!.locator('select').last().selectOption('pt-BR'),
    () => press(screen, 'Spieler verwalten'),
    tile('Ben', 'Fernbedienung geben'),
    tile('Dan', 'Entfernen'),
    save,
  );
  await wait(2000);
  console.log(await film.save(`${media}/lobby-settings`));
});

/** Scrolls the open card to its end, or back to its top, slowly enough to be followed. */
async function glide(screen: Page, way: 1 | -1): Promise<void> {
  await screen
    .locator('dialog[open] .card-body')
    .evaluate(
      (body, way) => body.scrollBy({ top: way * body.scrollHeight, behavior: 'smooth' }),
      way,
    );
  await wait(1500);
}

/** A still of the screen as a WebP, for the documentation. */
async function still(screen: Page, name: string): Promise<void> {
  const png = path(mkdtempSync(path(tmpdir(), 'couch-chaos-still-')), 'still.png');
  await screen.screenshot({ path: png });
  execFileSync('ffmpeg', [
    ...['-y', '-loglevel', 'error', '-i', png],
    ...['-c:v', 'libwebp', '-quality', '82', `${media}/${name}.webp`],
  ]);
}

newInstall('downloads', async ({ screen }) => {
  newInstall.setTimeout(5 * 60_000);
  await shared(screen);
  await expect(screen.getByTestId('no-game')).toBeVisible();
  const bar = screen.locator('dialog header').getByRole('progressbar');

  const film = new Film(screen);
  await film.start();
  await steps(
    () => screen.getByTestId('game').click(),
    () => press(screen, 'Check for game updates'),
    // The games still to be downloaded, grayed out, and one of them on its own.
    async () => {
      await screen.locator('.games .offer').first().scrollIntoViewIfNeeded();
      await still(screen, 'grayed-games');
    },
    () => glide(screen, 1),
    async () => {
      const get = screen.getByRole('button', { name: /^Download Couch Court/ });
      await get.click();
      await expect(get).toHaveCount(0, { timeout: 30_000 });
    },
    () => glide(screen, -1),
    // Download all, stopped partway: what has arrived stays.
    async () => {
      await screen.getByRole('button', { name: /^Download all/ }).click();
      await expect(bar).toBeVisible();
      await wait(3200);
      await still(screen, 'download-bar');
    },
    async () => {
      await press(screen, 'Cancel download');
      await expect(screen.getByRole('button', { name: /^Download all/ })).toBeEnabled({
        timeout: 30_000,
      });
      await still(screen, 'two-groups');
    },
    async () => {
      await screen.getByRole('button', { name: /^Download all/ }).click();
      await expect(screen.locator('.games .pick')).toHaveCount(8, { timeout: 60_000 });
    },
    // One game is removed, with a bar in the header, and the list stays where it is.
    async () => {
      const remove = screen.getByRole('button', { name: 'Remove Couch Court' });
      await remove.scrollIntoViewIfNeeded();
      await wait(1000);
      await remove.click();
      await wait(450);
      await still(screen, 'removing');
      await expect(bar).toHaveCount(0, { timeout: 30_000 });
      // "Download all" is back for the one that is missing.
      await expect(screen.getByRole('button', { name: /^Download all/ })).toBeVisible();
      await still(screen, 'download-all-one');
    },
    () => glide(screen, -1),
    // All of them: it asks first.
    () => press(screen, 'Remove all'),
    () => press(screen, 'Keep'),
    async () => {
      await press(screen, 'Remove all');
      await still(screen, 'remove-all');
    },
    async () => {
      await press(screen, 'Yes, remove all');
      await expect(screen.locator('.games .offer')).toHaveCount(8, { timeout: 30_000 });
    },
    async () => {
      await screen.getByRole('button', { name: /^Download all/ }).click();
      await expect(screen.locator('.games .pick')).toHaveCount(8, { timeout: 60_000 });
    },
    () => screen.getByRole('button', { name: 'Hands Off the Cake', exact: true }).click(),
    () => press(screen, 'Save'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/downloads`));
});

test('remote', async ({ screen, openPhone }) => {
  await shared(screen);
  const phones = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const [ana] = phones;
  const sheet = ana!.getByRole('dialog', { name: 'You have the remote' });
  const tap = (name: string) => () => press(ana!, name);
  const inSheet = (name: string) => () => sheet.getByRole('button', { name, exact: true }).click();

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => ana!.getByLabel('Rounds').selectOption('3'),
    tap('Start'),
    async () => {
      for (const page of phones) await press(page, 'Got it');
      await press(screen, 'Skip');
      await expect(ana!.getByLabel('Your answer')).toBeVisible();
    },
    tap('Remote'),
    inSheet('Pause'),
    inSheet('Resume'),
    inSheet('Mute TV'),
    inSheet('Unmute TV'),
    inSheet('End game'),
    inSheet('Tap again to end the game'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/remote`));
});

test('during-a-game', async ({ screen, openPhone }) => {
  await shared(screen);
  const [ana] = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => press(screen, 'Start'),
    () => press(screen, 'Pause'),
    () => press(screen, 'Resume'),
    () => press(screen, 'Skip'),
    () => screen.locator('.toolbar').getByRole('button', { name: 'Settings' }).click(),
    () => press(screen, 'End game'),
    () => press(screen, 'Press again to end the game'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/during-a-game`));
});

test('controller', async ({ screen, openPhone }) => {
  await shared(screen);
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
  const button = (code: number) => async () => {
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

  const film = new Film(screen);
  await film.start();
  await steps(...[DOWN, LEFT, DOWN, LEFT, UP, RIGHT, A, DOWN, RIGHT, A].map(button));
  await wait(2000);
  console.log(await film.save(`${media}/controller`));
});

test('second-screen', async ({ screen, openPhone, browser, game }) => {
  await shared(screen);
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

  const film = new Film(screen, other);
  await film.start();
  await steps(
    () => press(screen, 'Player settings'),
    () => screen.locator('dialog .screens button').click(),
    () => screen.locator('dialog .save').click(),
    () => other.getByLabel('Rounds').selectOption('3'),
  );
  await wait(2000);
  console.log(await film.save(`${media}/second-screen`));
  await context.close();
});

/** A host that is told of a newer app, from a release made and signed here. */
const withNewApp = test.extend({
  // Playwright wants the pattern, also with no fixture in it.
  // eslint-disable-next-line no-empty-pattern
  game: async ({}, use) => {
    const folder = mkdtempSync(path(tmpdir(), 'couch-chaos-release-'));
    const builtIn = appWithGames();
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

    const game = await openGame({ builtIn }, [0], {
      library: { auto: true, state: 'idle', appCheck: 'idle', available: [] },
      onRequest: (request) => void books.handle(request),
    });
    const books = librarian(
      {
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
      },
      { changed: (library) => game.host.setLibrary(library), installed: async () => {} },
    );
    game.host.setAddresses(['192.168.1.20']);
    await use(game);
    await game.close();
    rmSync(folder, { recursive: true, force: true });
    rmSync(builtIn, { recursive: true, force: true });
  },
});

withNewApp('app-update', async ({ screen }) => {
  await shared(screen);

  const film = new Film(screen);
  await film.start();
  await steps(
    () => screen.locator('.top button').click(),
    () => press(screen, 'Check for app updates'),
    () => screen.getByRole('button', { name: /^Update the app/ }).click(),
  );
  await wait(3000);
  console.log(await film.save(`${media}/app-update`));
});

/** Made up for the demo, as a host might write them about their own evening. */
const OWN_PROMPTS = [
  'The real reason the pizza is late.',
  'What our Wi-Fi password should be.',
  'A rule for this sofa that everyone will hate.',
  'The title of a film about this evening.',
  'Something never to say to the host.',
  'The worst snack to bring next time.',
].map((en, i) => ({ id: `ours-${i + 1}`, en }));

/** A host whose owner has written prompts of their own. */
const withOwnPrompts = test.extend({
  // Playwright wants the pattern, also with no fixture in it.
  // eslint-disable-next-line no-empty-pattern
  game: async ({}, use) => {
    const data = mkdtempSync(path(tmpdir(), 'couch-chaos-prompts-'));
    const builtIn = appWithGames();
    writeFileSync(path(data, 'prompts.json'), JSON.stringify(OWN_PROMPTS, null, 2));
    const game = await openGame({ builtIn, data }, [0]);
    expect(game.promptProblem).toBeUndefined();
    game.host.setAddresses(['192.168.1.20']);
    await use(game);
    await game.close();
    rmSync(data, { recursive: true, force: true });
    rmSync(builtIn, { recursive: true, force: true });
  },
});

withOwnPrompts('own-prompts', async ({ screen, openPhone }) => {
  await shared(screen);
  const phones = await seat(openPhone, ['Ana', 'Ben', 'Cleo']);
  const [ana] = phones;

  const film = new Film(screen, ana!);
  await film.start();
  await steps(
    () => press(screen, 'Start'),
    async () => {
      for (const page of phones) await press(page, 'Got it');
      await press(screen, 'Skip');
      await expect(ana!.getByLabel('Your answer')).toBeVisible();
    },
  );
  await wait(3000);
  console.log(await film.save(`${media}/own-prompts`));
});
