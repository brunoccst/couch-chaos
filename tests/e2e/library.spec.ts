/**
 * Installing and removing games with a real host, which restarts its server each time. The
 * screen stays as it is throughout: no page load, the same open card, the same place in it.
 */
import type { Page } from '@playwright/test';
import { GAMES } from '../../tools/build-packages/games.ts';
import { newInstall } from '../new-install.ts';
import { expect, setLanguage } from './fixtures.ts';

const PUBLISHED = Object.values(GAMES).filter((game) => game.ships !== 'later').length;

const card = (screen: Page) => screen.getByRole('dialog');
const button = (screen: Page, name: string | RegExp) =>
  screen.getByRole('button', { name, exact: true });
const scrolled = (screen: Page) =>
  card(screen)
    .locator('.card-body')
    .evaluate((body) => body.scrollTop);

/** Counts the loads and tells a page that was loaded again from the one before it. */
async function watchLoads(screen: Page): Promise<() => Promise<unknown>> {
  let loads = 0;
  screen.on('load', () => (loads += 1));
  await screen.evaluate(() => {
    Object.assign(window, { stayed: true });
    document.querySelector('dialog')!.dataset['stayed'] = 'yes';
  });
  return async () => [
    loads,
    await screen.evaluate(() => (window as { stayed?: boolean }).stayed),
    await card(screen).getAttribute('data-stayed'),
  ];
}
const UNTOUCHED = [0, true, 'yes'];

newInstall('games come and go without the screen loading again', async ({ screen }) => {
  newInstall.setTimeout(3 * 60_000);
  await screen.setViewportSize({ width: 1333, height: 720 });
  await screen.getByTestId('game').click();
  const loads = await watchLoads(screen);
  const downloaded = card(screen).getByRole('list', { name: 'Downloaded' }).locator(':scope > li');
  const available = card(screen)
    .getByRole('list', { name: 'Available to download' })
    .locator(':scope > li');
  const status = card(screen).locator('header [role="status"]');

  await button(screen, 'Check for game updates').click();
  await expect(available).toHaveCount(PUBLISHED);
  // With nothing installed there is no heading for it, and nothing to remove.
  await expect(card(screen).getByRole('heading', { name: 'Downloaded' })).toHaveCount(0);

  // One game moves up into its group, and the focus goes with it.
  const get = button(screen, /^Download Couch Court/);
  await get.scrollIntoViewIfNeeded();
  await get.click();
  await expect(downloaded).toHaveCount(1, { timeout: 30_000 });
  await expect(available).toHaveCount(PUBLISHED - 1);
  await expect(card(screen).locator('.games button.pick')).toBeFocused();
  // One game has no "Remove all".
  await expect(button(screen, 'Remove all')).toHaveCount(0);

  await button(screen, /^Download all/).click();
  await expect(downloaded).toHaveCount(PUBLISHED, { timeout: 60_000 });
  await expect(card(screen).getByRole('heading', { name: 'Available to download' })).toHaveCount(0);

  // A removal fills a bar in the header, and the list stays where it was.
  const remove = button(screen, 'Remove That Wasn’t Me');
  await remove.scrollIntoViewIfNeeded();
  const before = await scrolled(screen);
  await remove.click();
  const bar = card(screen).locator('header').getByRole('progressbar');
  await expect(bar).toHaveAccessibleName('Removing That Wasn’t Me…');
  await expect(card(screen).locator('.games button', { hasText: 'Removing…' })).toHaveCount(1);
  await expect(button(screen, 'Remove Couch Court')).toBeDisabled();
  await expect(available).toHaveCount(1, { timeout: 30_000 });
  await expect(bar).toHaveCount(0);
  await expect(downloaded).toHaveCount(PUBLISHED - 1);
  expect(await scrolled(screen)).toBe(before);
  // One game missing is enough for "Download all".
  await expect(button(screen, /^Download all/)).toBeEnabled();
  expect(await loads()).toEqual(UNTOUCHED);

  // "Remove all" asks first. "Keep" covers where it was, so that a double tap keeps the games.
  const all = button(screen, 'Remove all');
  await all.scrollIntoViewIfNeeded();
  for (const language of ['de', 'pt-BR', 'en']) {
    await card(screen).locator('[data-back]').click();
    await setLanguage(screen, language);
    await screen.getByTestId('game').click();
    for (const size of [
      { width: 1280, height: 650 },
      { width: 1920, height: 1080 },
      { width: 1333, height: 720 },
    ]) {
      await screen.setViewportSize(size);
      const first = card(screen).locator('.shelf button').first();
      const was = (await first.boundingBox())!;
      await first.click();
      const keep = card(screen).locator('.shelf button').last();
      await expect(keep).toBeFocused();
      const now = (await keep.boundingBox())!;
      expect(now.x, `${language} ${size.width}`).toBeLessThanOrEqual(was.x + 1);
      expect(now.x + now.width).toBeGreaterThanOrEqual(was.x + was.width - 1);
      expect(Math.abs(now.y - was.y)).toBeLessThan(4);
      await screen.screenshot({ path: `test-results/library/${language}-ask-${size.width}.png` });
      await screen.mouse.click(was.x + was.width / 2, was.y + was.height / 2);
      await expect(card(screen).locator('.shelf button')).toHaveCount(1);
    }
  }
  await expect(downloaded).toHaveCount(PUBLISHED - 1);

  // Closing the card drops the question.
  await all.click();
  await card(screen).locator('[data-back]').click();
  await screen.getByTestId('game').click();
  await expect(button(screen, 'Yes, remove all')).toHaveCount(0);

  const stayed = await watchLoads(screen);
  await all.click();
  await button(screen, 'Yes, remove all').click();
  await expect(bar).toHaveAccessibleName('Removing all games…');
  await expect(available).toHaveCount(PUBLISHED, { timeout: 30_000 });
  await expect(card(screen).getByRole('heading', { name: 'Downloaded' })).toHaveCount(0);
  await expect(bar).toHaveCount(0);
  await expect(card(screen)).toContainText('No game installed yet.');
  await expect(status).toHaveCount(0);
  await expect(button(screen, /^Download all/)).toBeEnabled();
  expect(await stayed()).toEqual(UNTOUCHED);
});
