import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FILTERS } from '../packages/core/src/index.ts';
import { GAMES } from './build-packages/games.ts';
import { PROPOSALS } from './compare/proposals.ts';
import { games, withTable } from './compare/table.ts';

const root = join(import.meta.dirname, '..');

describe('what every game says of itself', () => {
  it('is there for every game, in full', async () => {
    for (const game of Object.values(GAMES)) {
      expect(existsSync(join(root, game.folder, 'about.ts')), `${game.folder}/about.ts`).toBe(true);
    }
    for (const about of [...(await games(root)), ...PROPOSALS]) {
      for (const [field, value] of Object.entries(about)) {
        expect(String(value), `${about.name}: ${field}`).not.toBe('');
      }
      for (const filter of about.filters) expect(FILTERS, about.name).toContain(filter);
      expect(
        about.filters.includes('writing') && about.filters.includes('no-typing'),
        about.name,
      ).toBe(false);
    }
  });

  it('keeps no proposal for a game that is built', () => {
    const built = Object.values(GAMES).map((game) => game.names['en']);
    for (const { name } of PROPOSALS) expect(built).not.toContain(name);
  });

  it('matches the table in docs/games. If not, run `npm run compare`', async () => {
    const path = join(root, 'docs/games/README.md');
    const page = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
    expect(await withTable(root, path, page)).toBe(page);
  });
});
