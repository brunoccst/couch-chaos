import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { CONTENT_ID } from '../../packages/packs/src/index.ts';

/** Bundles the desktop app and copies the packages next to it. Build those first. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

rmSync(here('dist'), { recursive: true, force: true });
await build({
  entryPoints: [here('src/main.ts'), here('src/headless.ts')],
  outdir: here('dist'),
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron', 'bufferutil', 'utf-8-validate'],
  minify: true,
  legalComments: 'none',
});
// Every game is downloaded from the lobby.
cpSync(here(`../../dist-packages/${CONTENT_ID}`), here(`dist/packages/${CONTENT_ID}`), {
  recursive: true,
});
cpSync(here('../update-key.pem'), here('dist/update-key.pem'));
