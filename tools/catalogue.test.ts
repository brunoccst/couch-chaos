import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalogue } from './build-packages/catalogue.ts';
import { GAMES, type Game } from './build-packages/games.ts';

const root = join(import.meta.dirname, '..');

describe('the catalogue of games to download', () => {
  it('has an icon and steps in every language for each published game', async () => {
    const found = await catalogue(root, GAMES);
    const published = Object.keys(GAMES).filter((id) => GAMES[id]!.ships !== 'later');
    expect(Object.keys(found)).toEqual(published);
    for (const [id, { icon, steps, filters }] of Object.entries(found)) {
      expect(filters.length, id).toBeGreaterThan(0);
      expect(icon, id).toMatch(/^<svg .*<\/svg>$/s);
      expect(Object.keys(steps), id).toEqual(['en', 'de', 'pt-BR']);
      for (const list of Object.values(steps)) {
        expect(list, id).toHaveLength(4);
        for (const step of list) expect(step, id).toBeTruthy();
      }
    }
  });

  it('leaves out games that are not released', async () => {
    const later: Game = { ...GAMES['bad-answers']!, ships: 'later' };
    expect(await catalogue(root, { later })).toEqual({});
  });
});
