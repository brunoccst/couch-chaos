import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

test.use({ laterGame: 'that-wasnt-me' });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test('a full game of three questions', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 800 });
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'That Wasn’t Me' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  await screen.getByLabel('Questions').selectOption('3');
  const phones: Page[] = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  await press(screen, 'Start');
  await expect(screen.getByTestId('intro-step')).toContainText('personal question');
  for (const phone of phones) await press(phone, 'Got it');

  for (let question = 1; question <= 3; question += 1) {
    await expect(screen.getByText(`Question ${question} of 3`)).toBeVisible();
    for (const [i, phone] of phones.entries()) {
      await expect(phone.getByTestId('frame')).toContainText('Word it like ');
      await phone.getByLabel('Your true answer').fill(`answer ${i} of ${question}`);
      await press(phone, 'Send');
    }
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(4);
    for (const phone of phones) {
      const picks = phone.locator('.choices select');
      await expect(picks).toHaveCount(3);
      for (let n = 0; n < 3; n += 1) await picks.nth(n).selectOption({ index: 1 });
      if (question === 1 && phone === phones[0]) {
        await phone.screenshot({ path: 'test-results/masks-phone.png' });
      }
      await press(phone, 'Done');
    }
    await press(screen, 'Skip');
    await expect(screen.getByTestId('cards')).toContainText('The game made this up.');
    await expect(screen.getByTestId('cards')).toContainText('Ana wrote this.');
    if (question === 1) {
      await screen.waitForTimeout(2000);
      await screen.screenshot({ path: 'test-results/masks-reveal.png' });
      expect(
        await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
      ).toBe(true);
    }
    await press(screen, 'Skip');
  }
  await expect(screen.getByRole('heading', { name: 'Final scores' })).toBeVisible();
});

test('eight players fit one screen', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 720 });
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'That Wasn’t Me' }).click();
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
  for (const [i, phone] of phones.entries()) {
    await phone.getByLabel('Your true answer').fill(`a rather long made up answer number ${i}`);
    await press(phone, 'Send');
  }
  await press(screen, 'Skip');
  await press(screen, 'Skip');
  await expect(screen.getByTestId('cards')).toContainText('Ana wrote this.');
  await screen.waitForTimeout(2000);
  await screen.screenshot({ path: 'test-results/masks-full.png' });
  expect(await screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(
    true,
  );
});
