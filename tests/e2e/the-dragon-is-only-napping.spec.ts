/** One look with real pages: two thieves grab, one lets go, and the dragon opens its eye. */
import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function hold(phone: Page): Promise<void> {
  const box = (await phone.locator('.grab').boundingBox())!;
  await phone.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await phone.mouse.down();
}

test.use({ laterGame: 'the-dragon-is-only-napping' });

test('rewards the one who lets go and catches the one who holds on', async ({
  screen,
  openPhone,
}) => {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'The Dragon Is Only Napping', exact: true }).click();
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

  let dragon: Page | undefined;
  const thieves: Page[] = [];
  for (const phone of phones) {
    await expect(phone.getByTestId('task')).toBeVisible();
    if ((await phone.getByTestId('task').textContent())!.startsWith('You are the dragon')) {
      dragon = phone;
    } else thieves.push(phone);
  }
  const [careful, greedy] = thieves as [Page, Page];
  await expect(careful.locator('.grab')).toBeVisible({ timeout: 10_000 });
  await hold(careful);
  await hold(greedy);
  await expect(screen.locator('.thieves li[data-state="holding"]')).toHaveCount(2);
  await press(dragon!, 'Fake snort · 2 left');
  await expect(screen.getByTestId('snort')).toBeAttached();
  // Long enough to be worth something.
  await careful.waitForTimeout(1500);
  await careful.mouse.up();
  await expect(screen.locator('.thieves li[data-state="safe"]')).toHaveCount(1);
  await press(dragon!, 'Open your eye!');
  await expect(screen.locator('.thieves li[data-state="caught"]')).toHaveCount(1);
  await expect(greedy.getByTestId('task')).toContainText('Caught!');
  await expect(careful.getByTestId('task')).toContainText('You kept');
  await expect(screen.getByTestId('prompt')).toContainText('The dragon snatched');
});
