import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { CONTENT_ID } from '../../packages/packs/src/index.ts';
import { APP_GAMES } from '../../tools/build-packages/games.ts';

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
// The other published games are downloaded from the lobby.
for (const id of [CONTENT_ID, ...APP_GAMES]) {
  cpSync(here(`../../dist-packages/${id}`), here(`dist/packages/${id}`), { recursive: true });
}
cpSync(here('../update-key.pem'), here('dist/update-key.pem'));
