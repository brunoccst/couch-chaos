// The apps carry no games, so the tests put some into the app under test.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPackage, extractAll } from '@electron/asar';
import { FIRST_GAMES } from '../../packages/packs/src/index.ts';

const root = fileURLToPath(new URL('../..', import.meta.url));

function copyGames(packages: string): void {
  for (const id of FIRST_GAMES) {
    cpSync(join(root, 'dist-packages', id), join(packages, id), { recursive: true });
  }
}

/** Into the packaged app at `executable`, or into the built source folder without one. */
export async function addGames(executable: string | undefined): Promise<void> {
  if (!executable) {
    copyGames(join(root, 'apps/desktop/dist/packages'));
    return;
  }
  const resources = process.platform === 'darwin' ? '../Resources' : 'resources';
  const archive = join(dirname(executable), resources, 'app.asar');
  const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-asar-'));
  extractAll(archive, folder);
  copyGames(join(folder, 'dist/packages'));
  await createPackage(folder, archive);
  rmSync(folder, { recursive: true, force: true });
}
