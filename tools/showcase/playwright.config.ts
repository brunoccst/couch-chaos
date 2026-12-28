import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['capture.ts', 'features.ts', 'demos.ts'],
  outputDir: '../../out/showcase-results',
  workers: 1,
  timeout: 180_000,
  reporter: 'list',
});
