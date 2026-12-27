import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

/** Fills dist/assets, which Gradle packs into the APK. Build the web package first. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

rmSync(here('dist'), { recursive: true, force: true });
await build({
  entryPoints: [here('../../packages/android-host/src/main.ts')],
  outfile: here('dist/assets/host.js'),
  bundle: true,
  format: 'iife',
  // Both engines in the app understand this.
  target: 'es2022',
  minify: true,
  legalComments: 'none',
});
cpSync(here('../../packages/web/dist'), here('dist/assets/web'), { recursive: true });
