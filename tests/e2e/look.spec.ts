import type { Page } from '@playwright/test';
import { expect, test } from './fixtures.ts';

const SIZES = [
  { width: 1280, height: 800 },
  { width: 1920, height: 1080 },
];

/** Nothing may stick out sideways. Saves a picture for people to look at. */
async function check(page: Page, name: string): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, name).toBeLessThanOrEqual(0);
  await page.screenshot({ path: `test-results/look/${name}.png`, fullPage: true });
}

async function checkScreen(screen: Page, name: string): Promise<void> {
  for (const size of SIZES) {
    await screen.setViewportSize(size);
    await check(screen, `${name}-${size.width}`);
  }
}

for (const language of ['en', 'de', 'pt-BR'] as const) {
  test(`every page fits in ${language}`, async ({ screen, openPhone }) => {
    await screen.locator('.language select').selectOption(language);
    const phones: Page[] = [];
    for (const name of ['Maximiliane-Sophie', 'Ben', 'Cleo']) {
      const phone = await openPhone(language);
      await phone.getByRole('textbox').fill(name);
      await phone.locator('form button[type=submit]').click();
      phones.push(phone);
    }
    await expect(screen.getByTestId('players').getByRole('listitem')).toHaveCount(3);
    await checkScreen(screen, `${language}-lobby`);
    await check(phones[0]!, `${language}-phone-lobby`);

    const next = () => screen.locator('.controls button').first().click();
    await screen.locator('.start > button').click();
    await checkScreen(screen, `${language}-intro`);
    await check(phones[0]!, `${language}-phone-intro`);
    await next();
    await next();
    await checkScreen(screen, `${language}-answer`);
    await check(phones[0]!, `${language}-phone-answer`);
    for (const phone of phones) {
      await phone.locator('textarea').fill('A very long and thoroughly unhelpful answer indeed');
      await phone.locator('form button').click();
    }
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(3);
    await checkScreen(screen, `${language}-vote`);
    await check(phones[0]!, `${language}-phone-vote`);
    for (const phone of phones) await phone.locator('.choices button:enabled').first().click();
    await next();
    await expect(screen.getByTestId('standings')).toBeVisible();
    await checkScreen(screen, `${language}-results`);
    await check(phones[0]!, `${language}-phone-results`);
  });
}
