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
const list = JSON.parse(readFileSync(join(source, 'assets.json'), 'utf8')) as {
  source: string;
  licence: string;
  files: string[];
}[];

describe('audio, art and font files', () => {
  const present = readdirSync(source, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && ASSET_EXTENSIONS.has(extname(entry.name).toLowerCase()))
    .map((entry) => relative(source, join(entry.parentPath, entry.name)).split(sep).join('/'))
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
