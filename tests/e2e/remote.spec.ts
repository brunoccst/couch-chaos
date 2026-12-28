/** The first player's phone controls the game, and only that phone. */
import type { Locator, Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const button = (within: Page | Locator, name: string) =>
  within.getByRole('button', { name, exact: true });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'You have the remote' });
const openRemote = (page: Page) => button(page, 'Remote').click();

async function threePhones(openPhone: () => Promise<Page>): Promise<Page[]> {
  const phones = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    phones.push(phone);
  }
  return phones;
}

/** Nothing on a phone reaches past its width. */
const fits = async (page: Page, state: string) => {
  const extra = await page.evaluate(() => {
    const body = document.querySelector('dialog[open] .card-body, dialog[open] .sheet-body');
    return [
      document.documentElement.scrollWidth - innerWidth,
      body ? body.scrollWidth - body.clientWidth : 0,
    ];
  });
  expect.soft(extra, state).toEqual([0, 0]);
  await page.screenshot({ path: `test-results/remote/${state}.png` });
};

test('the lobby and a game are run from the first phone', async ({ screen, openPhone }) => {
  const [ana, ben] = await threePhones(openPhone);
  await expect(ana!.getByTestId('remote')).toContainText('You have the remote');
  await expect(ben!.getByTestId('remote')).toHaveCount(0);
  await expect(screen.getByRole('img', { name: 'Has the remote' })).toHaveCount(1);
  await fits(ana!, 'lobby');

  await ana!.getByLabel('Rounds').selectOption('3');
  await expect(screen.getByLabel('Rounds')).toHaveValue('3');

  await ana!.getByTestId('remote-game').click();
  await fits(ana!, 'games');
  await ana!.locator('.games button.pick').nth(1).click();
  await button(ana!, 'Save').click();
  await expect(screen.getByTestId('game')).toContainText('Suspiciously True');
  await ana!.getByTestId('remote-game').click();
  await ana!.locator('.games button.pick').nth(0).click();
  await button(ana!, 'Save').click();

  await button(ana!, 'Settings').click();
  await fits(ana!, 'settings');
  await ana!.getByLabel('Calm animations').check();
  await expect(screen.locator('html')).toHaveAttribute('data-motion', 'calm');
  await ana!.getByLabel('Language of the shared screen').selectOption('de');
  await expect(screen.getByText('Zum Mitspielen scannen')).toBeVisible();
  await ana!.getByLabel('Language of the shared screen').selectOption('en');
  await ana!.getByRole('button', { name: 'Back' }).click();

  await button(ana!, 'Start').click();
  await expect(screen.getByTestId('intro-step')).toBeVisible();

  // Pause says who paused, to everyone.
  await openRemote(ana!);
  await fits(ana!, 'sheet');
  await button(sheet(ana!), 'Pause').click();
  await expect(screen.getByText('Paused by Ana')).toBeVisible();
  await expect(ben!.getByText('Paused by Ana')).toBeVisible();
  await button(sheet(ana!), 'Resume').click();
  await expect(screen.getByText('Paused by Ana')).toHaveCount(0);

  await button(sheet(ana!), 'Mute TV').click();
  await expect(button(sheet(ana!), 'Unmute TV')).toBeVisible();

  // Skip past the introduction and the prompt, after which nobody can be cut off.
  await button(sheet(ana!), 'Skip').click();
  await openRemote(ana!);
  await button(sheet(ana!), 'Skip').click();
  const answer = ana!.getByLabel('Your answer');
  await answer.fill('A goldfish with opinions');
  await openRemote(ana!);
  await expect(button(sheet(ana!), 'Skip')).toHaveCount(0);
  await fits(ana!, 'sheet-answering');
  await button(sheet(ana!), 'Close').click();
  await expect(answer).toHaveValue('A goldfish with opinions');
  await expect(ben!.getByRole('button', { name: 'Remote' })).toHaveCount(0);

  // Ending a game asks twice.
  await openRemote(ana!);
  await button(sheet(ana!), 'End game').click();
  await button(sheet(ana!), 'Tap again to end the game').click();
  await expect(screen.getByTestId('game')).toBeVisible();
});

test('the remote can be passed on from a phone and from the shared screen', async ({
  screen,
  openPhone,
}) => {
  const [ana, ben, cleo] = await threePhones(openPhone);
  await button(ana!, 'Players').click();
  await fits(ana!, 'players');
  await ana!
    .getByRole('listitem')
    .filter({ hasText: 'Ben' })
    .getByRole('button', { name: 'Give the remote' })
    .click();
  await expect(ben!.getByTestId('remote')).toBeVisible();
  await expect(ana!.getByTestId('remote')).toHaveCount(0);

  await button(screen, 'Player settings').click();
  await screen
    .getByRole('dialog')
    .getByRole('listitem')
    .filter({ hasText: 'Cleo' })
    .getByRole('button', { name: 'Give the remote' })
    .click();
  await screen.screenshot({ path: 'test-results/remote/screen-players.png' });
  await button(screen, 'Save').click();
  await expect(cleo!.getByTestId('remote')).toBeVisible();

  // Removing takes two taps.
  await button(cleo!, 'Players').click();
  const anas = cleo!.getByRole('listitem').filter({ hasText: 'Ana' });
  await anas.getByRole('button', { name: 'Remove' }).click();
  await anas.getByRole('button', { name: 'Tap again to remove' }).click();
  await expect(screen.getByTestId('players').getByRole('listitem')).toHaveCount(2);
});
