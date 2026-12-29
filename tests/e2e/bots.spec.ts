/** One person and some bots play a whole game. */
import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

test.use({ laterGame: 'hands-off-the-cake' });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test('one person adds bots and plays to the end', async ({ screen, openPhone }) => {
  test.setTimeout(120_000);
  await screen.setViewportSize({ width: 1280, height: 800 });
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Hands Off the Cake' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  await screen.getByLabel('Rounds').selectOption('6');
  const ana = await openPhone();
  await join(ana, 'Ana');

  // One from the shared screen, one from the remote.
  await press(screen, 'Add bot');
  await ana.getByRole('button', { name: /Add bot/ }).click();
  const players = screen.getByTestId('players');
  await expect(players).toContainText('Bot Crumb');
  await expect(players).toContainText('Bot Button');
  await expect(players.locator('.antennas')).toHaveCount(2);
  await screen.screenshot({ path: 'test-results/bots-lobby.png' });
  await ana.screenshot({ path: 'test-results/bots-phone.png' });
  await press(screen, 'Remove Bot Button');
  await expect(players).not.toContainText('Bot Button');
  await press(screen, 'Add bot');

  await press(screen, 'Start');
  await press(ana, 'Got it');
  for (let round = 1; round <= 6; round += 1) {
    await expect(screen.getByText(`Round ${round} of 6`)).toBeVisible();
    // The bots say what they want without being told.
    await ana.locator('.choices button').first().click();
    await expect(screen.getByTestId('announced')).toContainText('Bot Button wants: ');
    await press(screen, 'Skip');
    await ana.locator('.choices button').first().click();
    // The bots grab too, which ends the stage.
    await expect(ana.getByTestId('craving')).toHaveCount(0, { timeout: 15_000 });
    await press(screen, 'Skip');
  }
  await expect(screen.getByRole('heading', { name: 'Final scores' })).toBeVisible();
});
