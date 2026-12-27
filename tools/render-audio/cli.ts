import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { renderFiles } from './src/render.ts';

const root = join(import.meta.dirname, '../..');
let total = 0;
for (const { path, data } of await renderFiles()) {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), data);
  total += data.length;
  console.log(`${path}  ${Math.round(data.length / 1024)} kB`);
}
console.log(`Total ${(total / 1024 / 1024).toFixed(2)} MB`);
