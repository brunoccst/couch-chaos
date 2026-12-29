import { defineConfig } from 'vitest/config';

export default defineConfig({
  // As the pages are built, so that a test can import a game's page code.
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  test: {
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts', 'tools/**/*.test.ts'],
  },
});
