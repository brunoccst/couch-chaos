import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();
const running = (page: Page) => page.evaluate(() => document.getAnimations().length);
const motion = (page: Page) => page.locator('html');

/** Plays one round of a three-round game up to the voting results. */
async function toResults(screen: Page, phones: Page[]): Promise<void> {
  await press(screen, 'Skip');
  for (const [i, phone] of phones.entries()) {
    await phone.getByLabel('Your answer').fill(`answer ${i}`);
    await press(phone, 'Send');
  }
  await press(phones[0]!, 'answer 1');
  await press(phones[1]!, 'answer 2');
  await press(phones[2]!, 'answer 1');
  await press(screen, 'Skip');
}

async function start(screen: Page, openPhone: () => Promise<Page>): Promise<Page[]> {
  await screen.getByLabel('Rounds').selectOption('3');
  const phones = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    phones.push(phone);
  }
  await press(screen, 'Start');
  await press(screen, 'Skip');
  return phones;
}

test('a game with animations, ending in confetti', async ({ screen, openPhone }) => {
  await expect(motion(screen)).toHaveAttribute('data-motion', 'full');
  const phones = await start(screen, openPhone);
  await toResults(screen, phones);
  const won = screen.getByTestId('cards').locator('.winner');
  await expect(won).toContainText('Ben+200Winner');
  await expect(won.getByRole('img', { name: '2 votes' })).toBeVisible();
  for (let round = 2; round <= 3; round += 1) {
    await press(screen, 'Skip');
    await toResults(screen, phones);
  }
  await press(screen, 'Skip');
  await expect(screen.locator('.confetti i')).toHaveCount(40);
  await expect(screen.getByTestId('standings').getByRole('listitem')).toHaveText([
    'Ben 600',
    'Cleo 300',
    'Ana 0',
  ]);
});

test.describe('on a device that asks for less motion', () => {
  // From the first load on. The host keeps what the first screen tells it, so a device setting
  // changed later would only count if that message had not arrived yet.
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('calm animations follow the device, and can be switched on and off', async ({
    screen,
    openPhone,
  }) => {
    await expect(motion(screen)).toHaveAttribute('data-motion', 'calm');
    const phones = await start(screen, openPhone);
    await toResults(screen, phones);
    await expect(screen.getByTestId('cards')).toContainText('+200');
    expect(await running(screen)).toBe(0);

    await screen.getByRole('button', { name: 'Settings' }).click();
    await screen.getByLabel('Calm animations').uncheck();
    await expect(motion(screen)).toHaveAttribute('data-motion', 'full');
    // The choice beats the device setting, and survives a reload.
    await screen.reload();
    await expect(motion(screen)).toHaveAttribute('data-motion', 'full');
  });
});

test('a reload in the middle of the results shows the right state', async ({
  screen,
  openPhone,
}) => {
  const phones = await start(screen, openPhone);
  await toResults(screen, phones);
  await screen.reload();
  const won = screen.getByTestId('cards').locator('.winner');
  await expect(won).toContainText('Ben+200Winner');
  await expect(won.getByRole('img', { name: '2 votes' })).toBeVisible();
  await expect(screen.getByTestId('standings')).toContainText('Ben 200');
});
