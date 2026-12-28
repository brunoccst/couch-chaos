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
