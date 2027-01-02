/** `npm run compare`: writes the comparison table again. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withTable } from './table.ts';

const root = join(import.meta.dirname, '../..');
const path = join(root, 'docs/games/README.md');
writeFileSync(path, await withTable(root, path, readFileSync(path, 'utf8')));
