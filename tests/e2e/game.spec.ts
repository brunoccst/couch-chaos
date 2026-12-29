import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

async function threePhones(openPhone: (locale?: string) => Promise<Page>) {
  const phones = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  return phones as [Page, Page, Page];
}

async function answer(phone: Page, text: string): Promise<void> {
  await phone.getByLabel('Your answer').fill(text);
  await phone.getByRole('button', { name: 'Send' }).click();
}

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test('a full game, from the introduction to the final scoreboard', async ({
  screen,
  openPhone,
}) => {
  await screen.getByLabel('Rounds').selectOption('3');
  await expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
  const [ana, ben, cleo] = await threePhones(openPhone);

  await press(screen, 'Start');
  await expect(screen.getByTestId('intro-step')).toContainText('worst helpful answer');
  for (const phone of [ana, ben, cleo]) await press(phone, 'Got it');

  for (let round = 1; round <= 3; round += 1) {
    await expect(screen.getByText(`Round ${round} of 3`)).toBeVisible();
    await press(screen, 'Skip');
    await answer(ana, `apple ${round}`);
    await expect(screen.getByTestId('done')).toHaveAccessibleName('1 of 3 done');
    await expect(screen.getByText(`apple ${round}`)).toBeHidden();
    await answer(ben, `banana ${round}`);
    await answer(cleo, `cherry ${round}`);

    await expect(ana.getByRole('button', { name: `apple ${round} (yours)` })).toBeDisabled();
    await press(ana, `banana ${round}`);
    await press(ben, `cherry ${round}`);
    await press(cleo, `banana ${round}`);
    await press(screen, 'Skip');
    const won = screen.getByTestId('cards').locator('.winner');
    await expect(won).toContainText('Ben+200Winner');
    await expect(won.getByRole('img', { name: '2 votes' })).toBeVisible();
    await expect(ben.getByText('You got 200 points.')).toBeVisible();
    await press(screen, 'Skip');
  }

  await expect(screen.getByRole('heading', { name: 'Take a bow!' })).toBeVisible();
  await expect(screen.getByTestId('standings').getByRole('listitem')).toHaveText([
    'Ben 600',
    'Cleo 300',
    'Ana 0',
  ]);
  await expect(ben.getByRole('heading', { name: 'You finished number 1.' })).toBeVisible();

  await press(screen, 'Play again');
  await expect(screen.getByText('Round 1 of 3')).toBeVisible();
  await expect(ben.getByTestId('score')).toHaveText('Your score: 0');
});

test('reloads, a late joiner, pause and remove in the middle of a round', async ({
  screen,
  openPhone,
}) => {
  const [ana, ben, cleo] = await threePhones(openPhone);
  await press(screen, 'Start');
  await press(screen, 'Skip');
  await press(screen, 'Skip');

  // Half-typed text and the game itself survive reloads.
  await ana.getByLabel('Your answer').fill('half a thought');
  await ana.reload();
  await expect(ana.getByLabel('Your answer')).toHaveValue('half a thought');
  await screen.reload();
  await expect(screen.getByTestId('prompt')).toBeVisible();

  const dan = await openPhone();
  await join(dan, 'Dan');
  await expect(dan.getByText('You play from the next round.')).toBeVisible();

  await press(screen, 'Pause');
  await expect(ben.getByText('Paused')).toBeVisible();
  await press(screen, 'Resume');
  await expect(ben.getByText('Paused')).toBeHidden();

  await press(screen, 'Settings');
  await screen.getByText('Players', { exact: true }).click();
  const dansRow = screen.getByRole('listitem').filter({ hasText: 'Dan' });
  await dansRow.getByRole('button', { name: 'Remove' }).click();
  await dansRow.getByRole('button', { name: 'Press again to remove' }).click();
  await expect(dan.getByText('The host removed you from the game.')).toBeVisible();
  await press(screen, '← Back');

  await answer(ben, 'banana');
  await answer(cleo, 'cherry');
  await press(ana, 'Send');
  await expect(screen.getByTestId('cards')).toContainText('half a thought');

  await press(screen, 'Settings');
  await press(screen, 'End game');
  await press(screen, 'Press again to end the game');
  await expect(screen.getByTestId('join-url')).toBeVisible();
  await expect(ana.getByText('You’re in!')).toBeVisible();
});
