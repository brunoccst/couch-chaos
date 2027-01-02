/** One tower with real pages: three builders, five floors, a talk, a guess and the result. */
import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.use({ laterGame: 'it-was-straight-a-minute-ago' });

test('builds a tower, guesses a wish and shows who got theirs', async ({ screen, openPhone }) => {
  // Five floors of drops, and half a minute of talk.
  test.setTimeout(150_000);
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'It Was Straight a Minute Ago', exact: true }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  await press(screen, 'Start');
  for (const phone of phones) await press(phone, 'Got it');

  for (const phone of phones) await expect(phone.getByTestId('wish')).toBeVisible();
  for (let floor = 1; floor <= 5; floor += 1) {
    await expect(screen.getByTestId('prompt')).toHaveText(`What goes on floor ${floor}?`, {
      timeout: 20_000,
    });
    // One to the left, one to the right and one lamp or whatever comes first: it stays up.
    for (const [i, phone] of phones.entries()) {
      await phone
        .locator('.offers button.' + (i === 0 ? 'left' : 'right'))
        .first()
        .click();
    }
    await expect(screen.getByTestId('tower').locator('.piece')).toHaveCount(3 * floor);
    if ((await screen.getByTestId('tower').getAttribute('data-fallen')) !== 'no') break;
    if (floor === 4) {
      await expect(phones[0]!.locator('.say li')).toHaveCount(3, { timeout: 20_000 });
      await expect(screen.getByTestId('prompt')).toHaveText('Guess a wish!', { timeout: 40_000 });
      for (const phone of phones) await phone.locator('.choices button').first().click();
    }
  }
  await expect(screen.getByTestId('wishes').getByRole('listitem')).toHaveCount(3, {
    timeout: 20_000,
  });
});
