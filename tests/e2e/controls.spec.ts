import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

async function threePhones(openPhone: () => Promise<Page>): Promise<void> {
  for (const name of ['Ana', 'Ben', 'Cleo']) await join(await openPhone(), name);
}

const focused = (page: Page) => page.locator(':focus');

/** Stands in for a controller, which a test browser does not have. */
async function fakeController(page: Page): Promise<(button: number) => Promise<void>> {
  await page.addInitScript(() => {
    const pressed = new Set<number>();
    Object.assign(window, { pressed });
    navigator.getGamepads = () => [
      {
        axes: [0, 0],
        buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.has(i) })),
      } as unknown as Gamepad,
    ];
  });
  await page.reload();
  const frames = () =>
    page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
  return async (button) => {
    await page.evaluate(
      (b) => (window as unknown as { pressed: Set<number> }).pressed.add(b),
      button,
    );
    await frames();
    await page.evaluate(
      (b) => (window as unknown as { pressed: Set<number> }).pressed.delete(b),
      button,
    );
    await frames();
  };
}

test('arrow keys and Enter reach everything needed to play', async ({ screen, openPhone }) => {
  await threePhones(openPhone);
  await expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();

  await screen.keyboard.press('ArrowDown');
  await expect(focused(screen)).toHaveText('Start');
  // Left reaches the choices, the number of rounds is below the game, and left changes it.
  await screen.keyboard.press('ArrowLeft');
  await expect(screen.getByTestId('game')).toBeFocused();
  await screen.keyboard.press('ArrowDown');
  await expect(screen.getByLabel('Rounds')).toBeFocused();
  await screen.keyboard.press('ArrowLeft');
  await expect(screen.getByLabel('Rounds')).toHaveValue('3');
  await screen.keyboard.press('ArrowUp');
  await screen.keyboard.press('ArrowRight');
  await expect(focused(screen)).toHaveText('Start');
  await screen.keyboard.press('Enter');
  await expect(screen.getByTestId('intro-step')).toBeVisible();

  await screen.keyboard.press('ArrowDown');
  await expect(focused(screen)).toHaveText('Skip');
  await screen.keyboard.press('ArrowRight');
  await expect(focused(screen)).toHaveText('Pause');
  await screen.keyboard.press('Enter');
  await expect(screen.getByText('Paused')).toBeVisible();
});

test('a controller starts and pauses a game', async ({ screen, openPhone }) => {
  const press = await fakeController(screen);
  await threePhones(openPhone);
  await expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  const [A, DOWN, RIGHT] = [0, 13, 15];

  await press(DOWN);
  await expect(focused(screen)).toHaveText('Start');
  await press(A);
  await expect(screen.getByTestId('intro-step')).toBeVisible();
  await press(DOWN);
  await press(RIGHT);
  await press(A);
  await expect(screen.getByText('Paused')).toBeVisible();
});

test('the shared screen fits a TV with eight players, without scrolling', async ({
  screen,
  openPhone,
}) => {
  const phones: Page[] = [];
  for (let number = 1; number <= 8; number += 1) {
    const phone = await openPhone();
    await join(phone, `Player number ${number}`);
    phones.push(phone);
  }
  await expect(screen.getByTestId('players').getByRole('listitem')).toHaveCount(8);

  const fits = async (name: string) => {
    for (const size of [
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
    ]) {
      await screen.setViewportSize(size);
      await screen.screenshot({
        path: `test-results/tv/${name}-${size.width}.png`,
        fullPage: true,
      });
      const extra = await screen.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight - innerHeight,
      ]);
      expect.soft(extra, `${name} at ${size.width}`).toEqual([0, 0]);
    }
  };
  const next = () => screen.locator('.controls button').first().click();

  await fits('lobby');
  await screen.getByRole('button', { name: 'Start' }).click();
  await fits('intro');
  await next();
  await next();
  await fits('answer');
  for (const phone of phones) {
    await phone
      .getByLabel('Your answer')
      .fill(
        'A very long and thoroughly unhelpful answer that goes on and on and on, sorry about that',
      );
    await phone.getByRole('button', { name: 'Send' }).click();
  }
  await fits('vote');
  // Readable from a couch: eight long answers and the question, on a full HD screen.
  const sizes = () =>
    screen.evaluate(() =>
      ['[data-testid="prompt"]', '.cards .answer'].map((selector) =>
        parseFloat(getComputedStyle(document.querySelector(selector)!).fontSize),
      ),
    );
  const [prompt, answer] = await sizes();
  expect(prompt).toBeGreaterThan(48);
  expect(answer).toBeGreaterThan(30);
  for (const phone of phones) await phone.locator('.choices button:enabled').first().click();
  await next();
  await expect(screen.getByTestId('standings')).toBeVisible();
  await fits('results');
});
