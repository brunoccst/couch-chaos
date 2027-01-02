/** The lobby never scrolls, and everything else opens in cards that can be saved or left. */
import type { Page } from '@playwright/test';
import { FIRST_GAMES } from '../../packages/packs/src/index.ts';
import type { Library } from '../../packages/protocol/src/index.ts';
import { GAMES } from '../../tools/build-packages/games.ts';
import { expect, join, setLanguage, test } from './fixtures.ts';

const SIZES = [
  { width: 1280, height: 650 },
  { width: 1333, height: 720 },
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

const NAMES = ['Maximiliane-Sophie', 'Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Finn', 'Wilhelmina'];

const library: Library = { auto: true, state: 'idle', appCheck: 'idle', available: [] };

const button = (screen: Page, name: string | RegExp) =>
  screen.getByRole('button', { name, exact: true });
const card = (screen: Page) => screen.getByRole('dialog');

/** How far the page, or the content of an open card, reaches past what can be seen. */
const overflow = (screen: Page) =>
  screen.evaluate(() => {
    const root = document.documentElement;
    const body = document.querySelector('dialog[open] .card-body');
    return [
      root.scrollWidth - innerWidth,
      root.scrollHeight - innerHeight,
      body ? body.scrollWidth - body.clientWidth : 0,
    ];
  });

test('the lobby and its cards fit at every size, in every language', async ({
  game,
  screen,
  openPhone,
}) => {
  game.host.setLibrary(library);
  const fits = async (state: string) => {
    for (const size of SIZES) {
      await screen.setViewportSize(size);
      expect.soft(await overflow(screen), `${state} at ${size.width}`).toEqual([0, 0, 0]);
      // Nothing is pushed out of the lobby's own boxes either.
      const cut = await screen.evaluate(
        () =>
          [...document.querySelectorAll('.join, .players, .start')].filter(
            (box) => box.scrollHeight > box.clientHeight + 1,
          ).length,
      );
      expect.soft(cut, `cut off in ${state} at ${size.width}`).toBe(0);
    }
    await screen.screenshot({ path: `test-results/cards/${state}.png` });
  };

  await fits('empty');
  const phones = [];
  for (const name of NAMES) {
    const phone = await openPhone();
    await join(phone, name);
    phones.push(phone);
  }
  await expect(screen.getByTestId('players').getByRole('listitem')).toHaveCount(8);
  await phones[1]!.context().close();
  await expect(screen.getByTestId('players')).toContainText('(away)');

  for (const language of ['de', 'pt-BR', 'en']) {
    await setLanguage(screen, language);
    for (const id of ['bad-answers', 'suspiciously-true', 'thats-not-a-horse']) {
      await screen.getByTestId('game').click();
      await fits(`${language}-games`);
      const index = ['bad-answers', 'suspiciously-true', 'thats-not-a-horse'].indexOf(id);
      await screen.locator('.games button.pick').nth(index).click();
      await screen.locator('dialog .save').click();
      await fits(`${language}-${id}`);
    }
    await screen.locator('.top button').click();
    await fits(`${language}-settings`);
    await screen.locator('dialog [data-back]').click();
    await screen.locator('.heading button').click();
    await fits(`${language}-players`);
    await screen.locator('dialog [data-back]').click();
  }
});

test('players are removed only on Save, and Back asks about changes', async ({
  screen,
  openPhone,
}) => {
  const ana = await openPhone();
  await join(ana, 'Ana');
  const ben = await openPhone();
  await join(ben, 'Ben');
  const players = screen.getByTestId('players').getByRole('listitem');
  const open = () => button(screen, 'Player settings').click();
  const markBen = () =>
    card(screen)
      .getByRole('listitem')
      .filter({ hasText: 'Ben' })
      .getByRole('button', { name: 'Remove' })
      .click();

  await open();
  await markBen();
  await button(screen, 'Cancel').click();
  await expect(card(screen)).toHaveCount(0);
  await expect(players).toHaveText(['Ana', 'Ben']);

  // Back closes at once without changes, and asks with them.
  await open();
  await card(screen).locator('[data-back]').click();
  await expect(card(screen)).toHaveCount(0);
  await open();
  await markBen();
  await screen.keyboard.press('Escape');
  await expect(card(screen)).toContainText('Save your changes?');
  await button(screen, 'Don’t save').click();
  await expect(players).toHaveText(['Ana', 'Ben']);
  await expect(button(screen, 'Player settings')).toBeFocused();

  // Someone who joins while the card is open appears, and stays.
  await open();
  await markBen();
  const cleo = await openPhone();
  await join(cleo, 'Cleo');
  await expect(card(screen).getByRole('listitem')).toHaveCount(3);
  await button(screen, 'Save').click();
  await expect(players).toHaveText(['Ana', 'Cleo']);
  await expect(ben.getByText('The host removed you from the game.')).toBeVisible();
});

test('settings can be tried and left, and are kept on Save', async ({ screen }) => {
  const motion = screen.locator('html');
  const open = () => button(screen, 'Settings').click();
  // The first slider is the music's, whatever the language calls it.
  const slider = () => card(screen).getByRole('slider').first();
  const music = () => slider().inputValue();

  await open();
  const before = await music();
  await slider().fill('0.2');
  await card(screen).getByLabel('Calm animations').check();
  await card(screen).getByRole('combobox').selectOption('de');
  await expect(motion).toHaveAttribute('data-motion', 'calm');
  await button(screen, 'Cancel').click();
  await expect(motion).not.toHaveAttribute('data-motion', 'calm');
  await expect(screen.getByText('Scan to join')).toBeVisible();

  await open();
  expect(await music()).toBe(before);
  await slider().fill('0.2');
  await card(screen).getByRole('combobox').selectOption('de');
  await button(screen, 'Save').click();
  await expect(screen.getByText('Zum Mitspielen scannen')).toBeVisible();
  await button(screen, 'Einstellungen').click();
  expect(await music()).toBe('0.2');
});

test('the app can be looked for alone', async ({ game, screen }) => {
  game.host.setLibrary(library);
  await button(screen, 'Settings').click();
  await expect(button(screen, 'Check for app updates')).toBeEnabled();

  game.host.setLibrary({ ...library, appCheck: 'up-to-date' });
  await expect(card(screen)).toContainText('The app is up to date.');
  game.host.setLibrary({ ...library, appCheck: 'failed' });
  await expect(card(screen)).toContainText('Is this device online?');
  game.host.setLibrary({ ...library, app: { version: '0.1.9', size: 2e6, canInstall: true } });
  await expect(button(screen, /^Update the app/)).toBeVisible();
});

test('a second screen starting the game closes the card', async ({
  context,
  game,
  screen,
  openPhone,
}) => {
  for (const name of ['Ana', 'Ben', 'Cleo']) await join(await openPhone(), name);
  await screen.getByTestId('game').click();
  // Each game's own card tells how it is played.
  const games = card(screen).locator('.games > li');
  await expect(games).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) {
    await expect(games.nth(index).locator('ol li')).toHaveCount(4);
  }
  // A long card scrolls inside, with Back still in view.
  await screen.setViewportSize({ width: 700, height: 400 });
  await expect(card(screen).locator('[data-back]')).toBeInViewport();

  const other = await context.newPage();
  await other.goto(`http://127.0.0.1:${game.port}/screen.html`);
  await other.getByRole('button', { name: 'Start' }).click();
  await expect(card(screen)).toHaveCount(0);
  // It stays closed when the host is back in its lobby.
  await screen.reload();
  await expect(screen.locator('main.stage')).toBeVisible();
});

test('the game list is still open after the page is loaded again', async ({ screen }) => {
  await screen.getByTestId('game').click();
  // What a host does after installing a game.
  await screen.reload();
  await expect(card(screen).locator('.games > li')).toHaveCount(3);

  await card(screen).locator('[data-back]').click();
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();
  await expect(card(screen)).toHaveCount(0);
});

/** The published games, as an update check lists them for a host that lacks them. */
const OFFERS = Object.entries(GAMES)
  .filter(([, game]) => game.ships !== 'later')
  .map(([id, game]) => ({ id, names: game.names, size: 2.1 * 1024 * 1024, needsNewApp: false }));

const offering = (installed: readonly string[]): Library => ({
  ...library,
  available: OFFERS.filter((offer) => !installed.includes(offer.id)),
});

const OFFERED = [
  { when: 'three games are installed', noGames: false, installed: FIRST_GAMES },
  { when: 'no game is installed', noGames: true, installed: [] },
];

for (const { when, noGames, installed } of OFFERED) {
  test.describe(`when ${when}`, () => {
    test.use({ noGames });

    test('the other games are shown grayed out, with their steps', async ({ game, screen }) => {
      game.host.setLibrary(offering(installed));
      for (const language of ['de', 'pt-BR', 'en']) {
        await setLanguage(screen, language);
        await screen.getByTestId('game').click();
        const gray = card(screen).locator('.games .offer');
        await expect(gray).toHaveCount(OFFERS.length - installed.length);
        for (let index = 0; index < (await gray.count()); index += 1) {
          await expect(gray.nth(index).locator('ol li')).toHaveCount(4);
          await expect(gray.nth(index).locator('img.game-icon')).toHaveCount(1);
          await expect(gray.nth(index).getByRole('button')).toContainText('2');
        }
        for (const size of SIZES) {
          await screen.setViewportSize(size);
          expect.soft(await overflow(screen), `${language} at ${size.width}`).toEqual([0, 0, 0]);
        }
        await screen.screenshot({
          path: `test-results/cards/${language}-offers-${installed.length}.png`,
        });
        await screen.locator('dialog [data-back]').click();
      }
    });
  });
}

test('only the button of a grayed-out game downloads it', async ({ game, screen }) => {
  const sent: string[] = [];
  screen.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => sent.push(String(payload))),
  );
  game.host.setLibrary(offering(FIRST_GAMES));
  await screen.reload();
  await screen.getByTestId('game').click();
  const gray = card(screen).locator('.games .offer').first();
  await gray.locator('.about').click();
  await gray.click({ position: { x: 4, y: 4 } });
  await gray
    .getByRole('button', { name: /^Download Nobody Leaves the Attic \(2\.1 MB\)$/ })
    .click();
  await expect.poll(() => sent.filter((frame) => frame.includes('"download"'))).toHaveLength(1);
});

test('a game the catalogue lacks has its name and button, and no blank box', async ({
  game,
  screen,
}) => {
  const unknown = { id: 'brand-new', names: { en: 'Brand New' }, size: 1e6, needsNewApp: false };
  game.host.setLibrary({ ...library, available: [unknown] });
  await screen.getByTestId('game').click();
  const gray = card(screen).locator('.games .offer');
  await expect(gray).toContainText('Brand New');
  await expect(gray.getByRole('button', { name: /^Download Brand New/ })).toBeVisible();
  await expect(gray.locator('ol')).toHaveCount(0);
  const height = (await gray.boundingBox())!.height;
  expect(height).toBeLessThan(200);
});

test('"Download all" and the progress bar share one place in the header', async ({
  game,
  screen,
}) => {
  const sent: string[] = [];
  screen.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => sent.push(String(payload))),
  );
  const idle: Library = { ...offering(FIRST_GAMES), batch: null, download: null };
  const [first, second] = idle.available;
  const one: Library = {
    ...idle,
    state: 'downloading',
    download: {
      game: first!.id,
      done: 1,
      total: 1,
      received: 1.3 * 1048576,
      size: 2.1 * 1048576,
      finished: [],
    },
  };
  const all: Library = {
    ...idle,
    state: 'downloading',
    batch: { done: 3, total: 5, failed: 0 },
    download: {
      game: second!.id,
      done: 3,
      total: 5,
      received: 5.9 * 1048576,
      size: 10.5 * 1048576,
      finished: [first!.id],
    },
  };
  const place = card(screen).locator('header .downloads');
  const downloadAll = place.getByRole('button', { name: /^Download all|^Alle|^Baixar/ });
  const bar = place.getByRole('progressbar');

  game.host.setLibrary(idle);
  await screen.reload();
  await screen.getByTestId('game').click();
  await expect(downloadAll).toHaveText('Download all (16.8 MB)');
  await expect(bar).toHaveCount(0);

  // The focus goes to Cancel with the swap, and back.
  await downloadAll.focus();
  game.host.setLibrary(all);
  const cancel = place.getByRole('button', { name: 'Cancel download', exact: true });
  await expect(cancel).toBeFocused();
  await expect(downloadAll).toHaveCount(0);
  await expect(place).toContainText('3 of 5');
  await expect(place).toContainText('5.9 of 10.5 MB');
  await expect(bar).toHaveAttribute('aria-valuenow', '56');
  const gray = card(screen).locator('.games .offer');
  await expect(gray.nth(0).getByRole('button')).toHaveText('Downloaded');
  await expect(gray.nth(1).getByRole('button')).toHaveText('Downloading…');
  await expect(gray.nth(2).getByRole('button')).toBeDisabled();
  await cancel.click();
  await expect
    .poll(() => sent.filter((frame) => frame.includes('cancel-download')))
    .toHaveLength(1);
  await cancel.focus();
  game.host.setLibrary({ ...idle, state: 'cancelled' });
  await expect(downloadAll).toBeFocused();
  await expect(card(screen).locator('header [role="status"]')).toHaveText('Download cancelled.');

  // It stays where it is while the games scroll, and fits at every size and in every language.
  for (const language of ['de', 'pt-BR', 'en']) {
    await screen.locator('dialog [data-back]').click();
    await setLanguage(screen, language);
    await screen.getByTestId('game').click();
    for (const [name, library] of Object.entries({ idle, one, all })) {
      game.host.setLibrary(library);
      await expect(name === 'idle' ? downloadAll : bar).toHaveCount(1);
      await expect(name === 'idle' ? bar : downloadAll).toHaveCount(0);
      for (const size of SIZES) {
        await screen.setViewportSize(size);
        await card(screen)
          .locator('.card-body')
          .evaluate((body) => body.scrollTo(0, 9999));
        expect.soft(await overflow(screen), `${language} ${name}`).toEqual([0, 0, 0]);
        await expect(place).toBeInViewport({ ratio: 1 });
        const box = (await place.boundingBox())!;
        const around = (await card(screen).boundingBox())!;
        const off = box.x + box.width / 2 - (around.x + around.width / 2);
        expect.soft(Math.abs(off), `${language} ${name} at ${size.width}`).toBeLessThan(30);
        await screen.screenshot({
          path: `test-results/cards/${language}-${name}-${size.width}.png`,
        });
      }
    }
  }

  // An app that cannot say how far it is shows only that it is busy.
  const old = { ...one };
  delete old.download;
  game.host.setLibrary(old);
  await expect(place).toHaveText('Downloading…');
  await expect(place.getByRole('button')).toHaveCount(0);
});

/** The games as removable, which the ones beside the app are not, and a host that is mute. */
async function removableGames(screen: Page): Promise<string[]> {
  const asked: string[] = [];
  await screen.routeWebSocket(/\/ws$/, (socket) => {
    const host = socket.connectToServer();
    socket.onMessage((data) => {
      if (String(data).includes('"library"')) asked.push(String(data));
      else host.send(data);
    });
    host.onMessage((data) =>
      socket.send(String(data).replaceAll('"removable":false', '"removable":true')),
    );
  });
  await screen.reload();
  return asked;
}

test('"Remove all" is left out for an app that cannot do it', async ({ game, screen }) => {
  await removableGames(screen);
  game.host.setLibrary(library);
  await screen.getByTestId('game').click();
  await expect(card(screen).getByRole('heading', { name: 'Downloaded' })).toBeVisible();
  await expect(button(screen, /^Remove /)).toHaveCount(3);
  await expect(button(screen, 'Remove all')).toHaveCount(0);
  game.host.setLibrary({ ...library, removeAll: true });
  await expect(button(screen, 'Remove all')).toBeEnabled();
});

test('a removal that does not happen says so', async ({ game, screen }) => {
  const asked = await removableGames(screen);
  game.host.setLibrary({ ...library, removeAll: true });
  await screen.getByTestId('game').click();
  await button(screen, 'Remove Bad Answers Only').click();
  await expect(card(screen).locator('header').getByRole('progressbar')).toBeVisible();
  await expect.poll(() => asked.filter((frame) => frame.includes('"remove"'))).toHaveLength(1);
  game.host.setLibrary({ ...library, removeAll: true, state: 'failed' });
  await expect(card(screen).locator('header [role="status"]')).toHaveText(
    'That could not be removed. Try again.',
  );
  await expect(card(screen).locator('header').getByRole('progressbar')).toHaveCount(0);
  await expect(button(screen, 'Remove Bad Answers Only')).toBeEnabled();
});

const shownGames = (screen: Page) =>
  card(screen)
    .locator('.games > li')
    .evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('data-game')));

test('the filter leaves the games that have every pressed word', async ({ game, screen }) => {
  game.host.setLibrary(offering(FIRST_GAMES));
  await screen.reload();
  await screen.getByTestId('game').click();
  const row = card(screen).getByRole('group', { name: 'Filter games' });
  const word = (name: string) => row.getByRole('button', { name: new RegExp(`^${name} \\d+$`) });
  await expect(card(screen).locator('.games > li')).toHaveCount(Object.keys(GAMES).length);

  await word('Drawing').click();
  await expect
    .poll(() => shownGames(screen))
    .toEqual(['thats-not-a-horse', 'have-you-seen-this-monster']);
  // The game that is chosen is hidden, so it is still named.
  await expect(card(screen).locator('footer')).toContainText('Chosen: Bad Answers Only');
  await expect(word('Talking')).toBeDisabled();

  await word('Drawing').click();
  await word('Talking').click();
  await word('Bluffing').click();
  await expect
    .poll(async () => (await shownGames(screen)).sort())
    .toEqual(['hands-off-the-cake', 'i-saw-everything', 'it-was-straight-a-minute-ago']);
  await word('All games').click();
  await expect(card(screen).locator('footer .note')).toHaveCount(0);

  for (const size of SIZES) {
    await screen.setViewportSize(size);
    expect.soft(await overflow(screen), `at ${size.width}`).toEqual([0, 0, 0]);
  }

  // Closing the window forgets it.
  await word('Drawing').click();
  await screen.locator('dialog [data-back]').click();
  await screen.getByTestId('game').click();
  await expect(word('All games')).toHaveAttribute('aria-pressed', 'true');
});

test('the first player’s phone filters the games too', async ({ openPhone }) => {
  const phone = await openPhone();
  await join(phone, 'Ana');
  await phone.getByTestId('remote-game').click();
  const row = card(phone).getByRole('group', { name: 'Filter games' });
  await row.getByRole('button', { name: /^Drawing 1$/ }).click();
  await expect(card(phone).locator('.games > li')).toHaveCount(1);
  await expect(card(phone).locator('footer')).toContainText('Chosen: Bad Answers Only');
  await phone.setViewportSize({ width: 320, height: 568 });
  // The page behind may scroll on a phone, but nothing reaches past its sides.
  const [page, , body] = await overflow(phone);
  expect([page, body]).toEqual([0, 0]);
  await phone.screenshot({ path: 'test-results/cards/phone-filter.png' });
});
