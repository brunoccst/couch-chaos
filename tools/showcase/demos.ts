/**
 * Films the videos with sound for docs/demos, which docs/index.html plays. Run with
 * `npm run showcase -- demos` after `npm run build`. Needs ffmpeg.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, join, test } from '../../tests/e2e/fixtures.ts';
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

test('choose-game', async ({ screen, openPhone }) => {
  await shared(screen);
  await showTaps(screen.context());
  await screen.reload();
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

test('lobby-settings', async ({ screen, openPhone }) => {
  await shared(screen);
  await showTaps(screen.context());
  await screen.reload();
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
