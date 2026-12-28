// The apps carry no games, so the tests put some beside them.
import { cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTENT_ID, FIRST_GAMES } from '../packages/packs/src/index.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

/** A copy of what the desktop app carries, with the three first games as if built in. */
export function appWithGames(): string {
  const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-app-'));
  cpSync(path(`../apps/desktop/dist/packages/${CONTENT_ID}`), join(folder, CONTENT_ID), {
    recursive: true,
  });
  for (const id of FIRST_GAMES) {
    cpSync(path(`../dist-packages/${id}`), join(folder, id), { recursive: true });
  }
  return folder;
}
