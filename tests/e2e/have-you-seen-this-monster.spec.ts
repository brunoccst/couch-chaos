/** One whole search with real pages: look, draw with a finger, and pick from the line-up. */
import type { Page } from '@playwright/test';
import { expect, join, test } from './fixtures.ts';

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.use({ laterGame: 'have-you-seen-this-monster' });

test('is drawn from memory and picked out of a line-up', async ({ screen, openPhone }) => {
  await screen.getByTestId('game').click();
  await screen.getByRole('button', { name: 'Have You Seen This Monster?', exact: true }).click();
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

  const artists: Page[] = [];
  let searcher: Page | undefined;
  for (const phone of phones) {
    await expect(phone.getByTestId('task')).toBeVisible();
    if ((await phone.getByTestId('task').textContent())!.startsWith('You are looking')) {
      searcher = phone;
    } else {
      artists.push(phone);
    }
  }
  expect(artists).toHaveLength(2);
  await expect(artists[0]!.getByTestId('monster')).toBeVisible({ timeout: 10_000 });
  await expect(searcher!.getByTestId('monster')).toHaveCount(0);

  // With two artists, each draws two parts.
  for (const artist of artists) {
    for (let part = 0; part < 2; part += 1) {
      const pad = artist.getByRole('img', { name: 'Your drawing pad' });
      await expect(pad).toBeVisible({ timeout: 10_000 });
      if (part === 1) {
        await press(artist, 'Need an idea?');
        await artist.getByRole('button', { name: 'Shape 1' }).click();
        await press(artist, 'Select');
      }
      const box = (await pad.boundingBox())!;
      await artist.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.3);
      await artist.mouse.down();
      await artist.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.7, { steps: 5 });
      await artist.mouse.up();
      const task = await artist.getByTestId('task').textContent();
      await press(artist, 'Done');
      await expect(artist.getByTestId('task')).not.toHaveText(task!);
    }
  }

  await expect(screen.getByTestId('suspects').getByRole('listitem')).toHaveCount(6);
  await searcher!.getByRole('button', { name: 'Suspect 1' }).click();
  await press(searcher!, 'That’s the one!');
  await expect(screen.getByTestId('verdict')).toBeVisible();
  await expect(screen.locator('[data-truth]')).toHaveCount(1);
});
