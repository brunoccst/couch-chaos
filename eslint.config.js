import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/** Packages that every host runs, so they must not depend on a platform. */
export const PORTABLE_FILES = [
  'packages/core/**/*.ts',
  'packages/games/*/src/**/*.ts',
  'packages/protocol/**/*.ts',
  'packages/host-runtime/**/*.ts',
  'packages/android-host/**/*.ts',
  'packages/packs/**/*.ts',
  'packages/i18n/**/*.ts',
];

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      'out/**',
      'dist-packages/**',
      'dist-test-packages/**',
      'dist-later-packages/**',
      '**/release/**',
      'coverage/**',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: PORTABLE_FILES,
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              // Only relative imports and our own packages.
              regex: '^(?!\\.\\.?/|@couch-chaos/)',
              message: 'Shared game code cannot import Node.js, browser or third-party modules.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'process',
        'Buffer',
        'require',
        'window',
        'document',
        'navigator',
        'localStorage',
        'fetch',
        'WebSocket',
        'setTimeout',
        'setInterval',
        'crypto',
      ],
      'no-restricted-properties': [
        'error',
        { object: 'Date', property: 'now', message: 'The host supplies the clock.' },
        { object: 'Math', property: 'random', message: 'The host supplies random values.' },
      ],
    },
  },
);
