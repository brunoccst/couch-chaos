import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  projects: [
    { name: 'pages', testDir: 'tests/e2e' },
    // Starts the real desktop app, so it needs a display.
    { name: 'desktop', testDir: 'tests/desktop' },
    // Drives the installed app on a running Android emulator.
    { name: 'android', testDir: 'tests/android', timeout: 180_000 },
  ],
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
});
