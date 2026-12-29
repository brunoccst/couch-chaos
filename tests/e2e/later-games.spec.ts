/** One stretch of each of these games that the app does not carry, with real pages. */
import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** Chooses the game, seats four phones and leaves the introduction. */
async function begin(screen: Page, openPhone: () => Promise<Page>, game: string) {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: game, exact: true }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  const names = ['Ana', 'Ben', 'Cleo', 'Dan'];
  const phones: Page[] = [];
  for (const name of names) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  await press(screen, 'Start');
  for (const phone of phones) await press(phone, 'Got it');
  return { phones, names };
}

test.describe('the attic', () => {
  test.use({ laterGame: 'nobody-leaves-the-attic' });

  test('writes a line, votes and catches someone', async ({ screen, openPhone }) => {
    const { phones, names } = await begin(screen, openPhone, 'Nobody Leaves the Attic');
    for (const [i, phone] of phones.entries()) {
      await phone.getByLabel('Your line').fill(`${names[i]} opens an old cupboard`);
      await press(phone, 'Send');
    }
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(4);
    for (const phone of phones) await phone.locator('.choices button:enabled').first().click();
    await expect(screen.getByTestId('cards').getByRole('img', { name: / votes?$/ })).toHaveCount(4);
    await press(screen, 'Skip');
    await expect(screen.getByText('is choosing who gets caught')).toBeVisible();
  });
});

test.describe('the court', () => {
  test.use({ laterGame: 'couch-court' });

  test('holds a trial up to the verdict', async ({ screen, openPhone }) => {
    const { phones } = await begin(screen, openPhone, 'Couch Court');
    await expect(screen.getByTestId('prompt')).toContainText('charged');
    const jury: Page[] = [];
    for (const phone of phones) {
      await expect(phone.getByTestId('prompt')).toBeVisible();
      if ((await phone.getByRole('textbox').count()) === 0) continue;
      jury.push(phone);
      await phone.getByRole('textbox').fill(`rubber boot ${jury.length}`);
      await press(phone, 'Send');
    }
    expect(jury).toHaveLength(2);
    await press(screen, 'Skip');
    await expect(screen.getByTestId('speaking')).toBeVisible();
    await press(screen, 'Skip');
    await expect(screen.getByTestId('speaking')).toBeVisible();
    await press(screen, 'Skip');
    for (const phone of jury) await phone.locator('.choices button').first().click();
    await expect(screen.getByTestId('verdict')).toBeVisible();
  });
});

test.describe('the parade', () => {
  test.use({ laterGame: 'i-saw-everything' });

  test('passes, and is asked about', async ({ screen, openPhone }) => {
    const { phones } = await begin(screen, openPhone, 'I Saw Everything');
    await expect(screen.getByTestId('parade')).toHaveAttribute('data-walkers', '6', {
      timeout: 10_000,
    });
    await press(screen, 'Skip');
    await expect(screen.getByTestId('prompt')).toBeVisible();
    const witness: Page[] = [];
    for (const phone of phones) {
      await expect(phone.getByTestId('prompt')).toBeVisible();
      if (await phone.getByTestId('truth').count()) witness.push(phone);
    }
    expect(witness).toHaveLength(1);
    await witness[0]!.locator('.choices button').first().click();
    await expect(screen.getByTestId('claim')).toBeVisible();
    for (const phone of phones.filter((phone) => phone !== witness[0])) {
      await phone.locator('.choices button').first().click();
    }
    await expect(screen.getByTestId('right')).toBeVisible();
  });
});
