import { cpSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Fills dist/assets, which Gradle packs into the APK. Build the packages first. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

rmSync(here('dist'), { recursive: true, force: true });
cpSync(here('../../dist-packages'), here('dist/assets/packages'), { recursive: true });
cpSync(here('../update-key.pem'), here('dist/assets/update-key.pem'));
