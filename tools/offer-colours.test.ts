import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { contrast } from './contrast.ts';

it('keeps the text of a grayed-out game readable', () => {
  const css = readFileSync(
    join(import.meta.dirname, '../packages/web/src/lobby/lobby.css'),
    'utf8',
  );
  const rule = css.split('.screen .games .tile.offer {')[1]!.split('}')[0]!;
  const colour = (property: string) =>
    new RegExp(`\\n\\s*${property}: (#[0-9a-f]{6});`).exec(rule)![1]!;
  expect(contrast(colour('color'), colour('background'))).toBeGreaterThanOrEqual(4.5);
});
