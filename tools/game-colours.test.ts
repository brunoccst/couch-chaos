/** Every game that brings its own colours keeps its text readable. */
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  GAME_COLOURS,
  GAME_TEXT_PAIRS,
  type GameColours,
} from '../packages/web/src/shared/theme.ts';
import { contrast } from './contrast.ts';

const games = join(import.meta.dirname, '../packages/games');
const own = readdirSync(games).filter((game) => existsSync(join(games, game, 'ui/colours.ts')));

describe('the colours a game may replace', () => {
  it.each(['(shared)', ...own])('are readable in %s', async (game) => {
    const url = pathToFileURL(join(games, game, 'ui/colours.ts')).href;
    const replaced: GameColours =
      game === '(shared)' ? {} : ((await import(url)) as { colours: GameColours }).colours;
    const colours = { ...GAME_COLOURS, ...replaced };
    for (const [text, on] of GAME_TEXT_PAIRS) {
      expect(contrast(colours[text], colours[on]), `${text} on ${on}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
