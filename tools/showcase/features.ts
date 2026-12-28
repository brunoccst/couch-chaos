/**
 * Takes the still picture on docs/features/README.md. The videos are in demos.ts. Run with `npm run showcase`, or
 * `npm run showcase -- features` for these alone, after `npm run build`.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { expect, test } from '../../tests/e2e/fixtures.ts';
import { showTaps } from './taps.ts';

const media = fileURLToPath(new URL('../../docs/features/media', import.meta.url));
mkdirSync(media, { recursive: true });

const button = (within: Page, name: string) => within.getByRole('button', { name, exact: true });

const shared = (screen: Page) => screen.setViewportSize({ width: 1280, height: 800 });

async function prepare(screen: Page): Promise<void> {
  await showTaps(screen.context());
  await shared(screen);
  await screen.reload();
  await expect(screen.getByTestId('game')).toBeVisible();
}

test('prompts', async ({ screen }) => {
  // The button is only there in the Android app, which gives the page this object.
  await screen.addInitScript(() => {
    Object.assign(window, { CouchChaosShell: { importPrompts: () => {} } });
  });
  await prepare(screen);
  await screen.getByTestId('game').click();
  await expect(button(screen, 'Import prompts')).toBeVisible();
  await button(screen, 'Import prompts').focus();
  await screen.screenshot({ path: `${media}/import-prompts.png`, scale: 'css' });
});
