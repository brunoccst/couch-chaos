/** Usage: node tools/publish-updates/cli.ts <private key .pem> <output folder> */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { publish } from './publish.ts';

const [keyFile, out] = process.argv.slice(2);
if (!keyFile || !out) {
  console.error('Name the private key file and the output folder.');
  process.exit(2);
}

const root = join(import.meta.dirname, '../..');
const packages = join(root, 'dist-packages');
const content = JSON.parse(readFileSync(join(packages, 'content/manifest.json'), 'utf8')) as {
  version: number;
};
const list = publish(packages, out, content.version, {
  privateKey: readFileSync(keyFile, 'utf8'),
  publicKey: readFileSync(join(root, 'apps/update-key.pem'), 'utf8'),
});
for (const { id, version, size } of list.packages) {
  console.log(`${id} ${version}  ${Math.round(size / 1024)} kB`);
}
