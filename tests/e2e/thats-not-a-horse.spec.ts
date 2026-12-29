import type { Page, WebSocketRoute } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function choose(screen: Page): Promise<void> {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'That’s Not a Horse' }).click();
  await screen.getByRole('button', { name: 'Save' }).click();
  await expect(screen.getByLabel('Drawings each')).toHaveValue('0');
}

async function seat(openPhone: () => Promise<Page>, names: string[]): Promise<Page[]> {
  const phones: Page[] = [];
  for (const name of names) {
    const phone = await openPhone();
    await join(phone, name);
    await expect(phone.getByText('You’re in!')).toBeVisible();
    phones.push(phone);
  }
  return phones;
}

/** Draws a line across the pad. Points are shares of its width. */
async function draw(phone: Page, from: [number, number], to: [number, number]): Promise<void> {
  const box = (await phone.getByRole('img', { name: 'Drawing pad' }).boundingBox())!;
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const;
  await phone.mouse.move(...at(from));
  await phone.mouse.down();
  await phone.mouse.move(...at(to), { steps: 12 });
  await phone.mouse.up();
}

const lines = (screen: Page) => screen.getByRole('img', { name: /^A drawing by / });

test('a full game of one drawing each, with a reload and a lost connection', async ({
  screen,
  openPhone,
}) => {
  await screen.setViewportSize({ width: 1280, height: 800 });
  await choose(screen);
  await screen.getByLabel('Drawings each').selectOption('1');
  const [ana, ben, cleo] = (await seat(openPhone, ['Ana', 'Ben', 'Cleo'])) as [Page, Page, Page];

  // Ana's connection goes through the test, which can cut it.
  let socket: WebSocketRoute | undefined;
  await ana.routeWebSocket(/.*/, (route) => {
    socket = route;
    route.connectToServer();
  });
  await ana.reload();

  await press(screen, 'Start');
  for (const phone of [ana, ben, cleo]) await press(phone, 'Got it');

  // The studio's own look: sky blue behind the phones, and paint over a new scene.
  await expect(ana.locator('.phone-backdrop')).toHaveCSS('background-color', 'rgb(127, 208, 238)');
  await expect(screen.locator('.scene-change')).toHaveCSS('position', 'fixed');

  const prompts = new Map<Page, string>();
  for (const phone of [ana, ben, cleo]) {
    await expect(phone.locator('.choices button')).toHaveCount(3);
    await phone.locator('.choices button').first().click();
    prompts.set(phone, (await phone.getByTestId('prompt').textContent())!);
  }
  await ana.screenshot({ path: 'test-results/drawing-pad.png' });

  // One line, then a reload, one more, then a lost connection and one more.
  await draw(ana, [0.1, 0.2], [0.9, 0.2]);
  await ana.reload();
  await draw(ana, [0.1, 0.5], [0.9, 0.5]);
  await socket!.close();
  await draw(ana, [0.1, 0.8], [0.9, 0.8]);
  await expect(ana.getByRole('button', { name: 'Done' })).toBeEnabled();
  await press(ana, 'Done');
  await press(ben, 'Thick pen');
  await draw(ben, [0.2, 0.2], [0.8, 0.8]);
  await press(ben, 'Done');
  await draw(cleo, [0.5, 0.2], [0.5, 0.8]);
  await press(cleo, 'Done');

  const byName = new Map([
    ['Ana', ana],
    ['Ben', ben],
    ['Cleo', cleo],
  ]);
  for (let turn = 0; turn < 3; turn += 1) {
    // The last drawing's answers are gone once the next one is up.
    await expect(screen.getByTestId('cards')).toBeHidden();
    await expect(lines(screen)).toBeVisible();
    const artist = (await lines(screen).getAttribute('aria-label'))!.replace('A drawing by ', '');
    await expect(lines(screen)).toHaveAttribute('data-lines', artist === 'Ana' ? '3' : '1');
    const others = [...byName].filter(([name]) => name !== artist);
    await expect(byName.get(artist)!.getByText('This is your drawing.')).toBeVisible();
    for (const [name, phone] of others) {
      await phone.getByLabel('Your title').fill(`${name} guesses ${turn}`);
      await press(phone, 'Send');
    }
    await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(5);
    const truth = prompts.get(byName.get(artist)!)!;
    for (const [, phone] of others) {
      await phone.locator('.choices button', { hasText: truth }).first().click();
    }
    await press(screen, 'Skip');
    await expect(screen.getByTestId('cards')).toContainText('The real title! Found by ');
    await screen.waitForTimeout(1500);
    if (turn === 0) await screen.screenshot({ path: 'test-results/drawing-results.png' });
    await press(screen, 'Skip');
  }

  await expect(screen.getByRole('heading', { name: 'Masterpieces' })).toBeVisible();
  // Each drawing: 100 to both guessers and 200 to the artist.
  await expect(screen.getByTestId('standings').getByRole('listitem')).toHaveText([
    'Ana 400',
    'Ben 400',
    'Cleo 400',
  ]);
});

test('eight titles and a drawing fit one screen', async ({ screen, openPhone }) => {
  await screen.setViewportSize({ width: 1280, height: 800 });
  await choose(screen);
  const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Maximiliane Sofi'];
  const phones = await seat(openPhone, names);
  await press(screen, 'Start');
  await press(screen, 'Skip');
  for (const phone of phones) {
    await phone.locator('.choices button').first().click();
    await draw(phone, [0.1, 0.1], [0.9, 0.9]);
    await press(phone, 'Done');
  }
  await expect(lines(screen)).toBeVisible();
  const artist = (await lines(screen).getAttribute('aria-label'))!.replace('A drawing by ', '');
  const others = phones.filter((_, i) => names[i] !== artist);
  for (const [i, phone] of others.entries()) {
    await phone.getByLabel('Your title').fill(`a rather long made up title for drawing no ${i}`);
    await press(phone, 'Send');
  }
  await expect(screen.getByTestId('cards').getByRole('listitem')).toHaveCount(8);
  const fits = () => screen.evaluate(() => document.documentElement.scrollHeight <= innerHeight);
  await screen.waitForTimeout(1500);
  expect(await fits(), 'guessing fits').toBe(true);
  for (const [i, phone] of others.entries()) {
    const next = `a rather long made up title for drawing no ${(i + 1) % others.length}`;
    await phone.getByRole('button', { name: next, exact: true }).click();
  }
  await press(screen, 'Skip');
  await screen.waitForTimeout(2000);
  await screen.screenshot({ path: 'test-results/drawing-eight.png' });
  expect(await fits(), 'results fit').toBe(true);
});
