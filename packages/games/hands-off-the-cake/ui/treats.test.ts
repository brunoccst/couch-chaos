import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { TREAT_IDS } from './art/treats.ts';

it('has a drawing of every treat', () => {
  const path = join(import.meta.dirname, '../../../../content/hands-off-the-cake/treats.json');
  const treats = JSON.parse(readFileSync(path, 'utf8')) as { id: string }[];
  expect(TREAT_IDS.sort()).toEqual(treats.map((treat) => treat.id).sort());
});
