import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTENT_ID } from '../../packages/packs/src/index.ts';
import { APP_GAMES } from '../../tools/build-packages/games.ts';

/** Fills dist/assets, which Gradle packs into the APK. Build the packages first. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

rmSync(here('dist'), { recursive: true, force: true });
// The other published games are downloaded from the lobby.
for (const id of [CONTENT_ID, ...APP_GAMES]) {
  cpSync(here(`../../dist-packages/${id}`), here(`dist/assets/packages/${id}`), {
    recursive: true,
  });
}
cpSync(here('../update-key.pem'), here('dist/assets/update-key.pem'));
