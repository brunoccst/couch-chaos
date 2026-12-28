/**
 * Films the videos with sound for docs/demos, which docs/index.html plays. Run with
 * `npm run showcase -- demos` after `npm run build`. Needs ffmpeg.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, join, test } from '../../tests/e2e/fixtures.ts';
import { Film, listen } from './film.ts';
import { wait } from './reel.ts';
import { showTaps } from './taps.ts';

const media = fileURLToPath(new URL('../../docs/demos', import.meta.url));
mkdirSync(media, { recursive: true });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.use({ launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] } });

test('play-a-round', async ({ screen, openPhone }) => {
  await listen(screen.context());
  await screen.setViewportSize({ width: 1280, height: 800 });
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();

  const phone = async () => {
    const page = await openPhone();
    await showTaps(page.context());
    await page.reload();
    return page;
  };
  const others: Page[] = [];
  for (const name of ['Ben', 'Cleo']) {
    const page = await phone();
    await join(page, name);
    others.push(page);
  }
  const ana = await phone();
  const all = [ana, ...others];

  const film = new Film(screen, ana);
  await film.start();
  await wait(2500);
  await ana.getByRole('textbox').pressSequentially('Ana', { delay: 200 });
  await press(ana, 'Join');
  await wait(2500);
  await press(screen, 'Start');
  await wait(4000);
  for (const page of all) {
    await press(page, 'Got it');
    await wait(300);
  }
  await press(screen, 'Skip');
  await expect(ana.getByLabel('Your answer')).toBeVisible();
  await wait(2500);
  const answers = [
    'We are now flying mostly by vibes',
    'Has anyone seen the left wing?',
    'I learned this from a video',
  ];
  await ana.getByLabel('Your answer').pressSequentially(answers[0]!, { delay: 60 });
  await press(ana, 'Send');
  for (const [i, page] of others.entries()) {
    await wait(900);
    await page.getByLabel('Your answer').fill(answers[i + 1]!);
    await press(page, 'Send');
  }
  await expect(ana.locator('.choices button').first()).toBeVisible();
  await wait(4000);
  await press(ana, answers[1]!);
  await wait(900);
  await press(others[0]!, answers[2]!);
  await wait(900);
  await press(others[1]!, answers[1]!);
  await expect(screen.getByTestId('cards')).toContainText('Winner', { timeout: 40_000 });
  await wait(6000);
  console.log(await film.save(`${media}/play-a-round`));
});
