import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

test.use({ laterGame: 'hands-off-the-cake' });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** The nth treat on the table, as a button on a phone. */
const treat = (phone: Page, n: number) => phone.locator('.choices button').nth(n);

test('a full game of six rounds', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 800 });
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Hands Off the Cake' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  await screen.getByLabel('Rounds').selectOption('6');
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  const [ana, ben, cleo] = phones as [Page, Page, Page];
  await press(screen, 'Start');
  await expect(screen.getByTestId('intro-step')).toContainText('secret craving');
  for (const phone of phones) await press(phone, 'Got it');

  for (let round = 1; round <= 6; round += 1) {
    await expect(screen.getByText(`Round ${round} of 6`)).toBeVisible();
    await expect(ana.getByTestId('craving')).toBeVisible();
    for (const phone of phones) await treat(phone, 0).click();
    await expect(screen.getByTestId('announced')).toContainText('Ben wants: ');
    await press(screen, 'Skip');
    await treat(ana, 1).click();
    await expect(ana.getByTestId('grabbed')).toBeVisible();
    await treat(ben, 0).click();
    await treat(cleo, 0).click();
    await expect(screen.getByTestId('table')).toContainText('Ana gets it');
    await expect(screen.getByTestId('table')).toContainText('Squashed! Ben, Cleo');
    if (round === 1) {
      expect(
        await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
      ).toBe(true);
      await screen.screenshot({ path: 'test-results/cake-reveal.png' });
      await ana.screenshot({ path: 'test-results/cake-phone.png' });
    }
    await press(screen, 'Skip');
  }
  await expect(screen.getByRole('heading', { name: 'Final scores' })).toBeVisible();
});

test('eight players fit one screen', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 720 });
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Hands Off the Cake' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Maximiliane Sofi']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  await press(screen, 'Start');
  await press(screen, 'Skip');
  for (const phone of phones) await treat(phone, 0).click();
  const fits = () => screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
  await screen.waitForTimeout(1500);
  await screen.screenshot({ path: 'test-results/cake-talk.png' });
  expect(await fits(), 'talk fits').toBe(true);
  await press(screen, 'Skip');
  for (const [i, phone] of phones.entries()) await treat(phone, i).click();
  await expect(screen.getByTestId('table')).toContainText('gets it');
  await screen.waitForTimeout(2000);
  await screen.screenshot({ path: 'test-results/cake-full.png' });
  expect(await fits(), 'reveal fits').toBe(true);
});
