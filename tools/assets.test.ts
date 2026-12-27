import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const ASSET_EXTENSIONS = new Set([
  '.gif',
  '.jpg',
  '.jpeg',
  '.mp3',
  '.ogg',
  '.otf',
  '.png',
  '.svg',
  '.ttf',
  '.wav',
  '.webp',
  '.woff',
  '.woff2',
]);

const source = join(import.meta.dirname, '../packages/web/src');
const games = join(import.meta.dirname, '../packages/games');

interface Group {
  source: string;
  licence: string;
  files: string[];
}

/** The pages and each game keep their own list, with paths from the folder that holds it. */
const owners = [source, ...readdirSync(games).map((game) => join(games, game, 'ui'))];

describe.each(owners)('audio, art and font files in %s', (owner) => {
  const list = JSON.parse(readFileSync(join(owner, 'assets.json'), 'utf8')) as Group[];
  const present = readdirSync(owner, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && ASSET_EXTENSIONS.has(extname(entry.name).toLowerCase()))
    .map((entry) => relative(owner, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  const listed = list.flatMap((group) => group.files).sort();

  it('are each listed with where they came from and their licence', () => {
    expect(listed).toEqual(present);
    for (const group of list) {
      expect(group.source).not.toBe('');
      expect(group.licence).not.toBe('');
    }
  });
});
