import type { Page } from '@playwright/test';
import type { SoundLog } from '../../packages/web/src/sound/cues.ts';
import { expect, join, test } from './fixtures.ts';

const sound = (screen: Page) =>
  screen.evaluate(
    (): SoundLog =>
      (window as { couchSound?: SoundLog }).couchSound ?? {
        music: null,
        snare: false,
        effects: [],
      },
  );
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function threePhones(openPhone: () => Promise<Page>): Promise<Page[]> {
  const phones = [];
  for (const name of ['Ana', 'Ben', 'Cleo']) {
    const phone = await openPhone();
    await join(phone, name);
    phones.push(phone);
  }
  return phones;
}

test('each stage asks for its own sound, and a reload replays nothing', async ({
  screen,
  openPhone,
}) => {
  await expect.poll(async () => (await sound(screen)).music).toBe('lobby');
  const phones = await threePhones(openPhone);
  await expect.poll(async () => (await sound(screen)).effects).toEqual(['pop-1', 'pop-2', 'pop-3']);

  await press(screen, 'Start');
  await expect.poll(async () => (await sound(screen)).music).toBe('intro');
  await press(screen, 'Skip');
  await expect.poll(async () => (await sound(screen)).effects).toContain('fanfare');
  await press(screen, 'Skip');
  await expect.poll(async () => (await sound(screen)).music).toBe('answer');
  await phones[0]!.getByLabel('Your answer').fill('one');
  await press(phones[0]!, 'Send');
  await expect.poll(async () => (await sound(screen)).effects).toContain('player-done');

  await screen.reload();
  await expect(screen.getByTestId('done')).toHaveAccessibleName('1 of 3 done');
  await expect.poll(async () => (await sound(screen)).music).toBe('answer');
  expect((await sound(screen)).effects).toEqual([]);

  // The tune goes on, only quieter.
  await press(screen, 'Pause');
  await expect(screen.getByRole('button', { name: 'Resume', exact: true })).toBeVisible();
  expect((await sound(screen)).music).toBe('answer');
});

test('the game goes on silently when the audio cannot be played', async ({
  context,
  screen,
  openPhone,
}) => {
  await context.route('**/*.mp3', (route) => route.fulfill({ status: 200, body: 'not audio' }));
  await screen.reload();
  // The button is only there while the browser holds the sound back.
  await screen
    .getByRole('button', { name: 'Turn sound on' })
    .click({ timeout: 2000 })
    .catch(() => {});
  await threePhones(openPhone);
  await press(screen, 'Start');
  await press(screen, 'Skip');
  await expect(screen.getByTestId('prompt')).toBeVisible();
});
