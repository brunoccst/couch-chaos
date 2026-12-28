import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CONTENT_ID } from '../../packages/packs/src/index.ts';

/** Fills dist/assets, which Gradle packs into the APK. Build the packages first. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

rmSync(here('dist'), { recursive: true, force: true });
// Every game is downloaded from the lobby.
cpSync(here(`../../dist-packages/${CONTENT_ID}`), here(`dist/assets/packages/${CONTENT_ID}`), {
  recursive: true,
});
cpSync(here('../update-key.pem'), here('dist/assets/update-key.pem'));
