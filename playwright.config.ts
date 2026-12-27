import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  projects: [
    { name: 'pages', testDir: 'tests/e2e' },
    // Starts the real desktop app, so it needs a display.
    { name: 'desktop', testDir: 'tests/desktop' },
  ],
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
});
