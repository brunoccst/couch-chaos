/**
 * Usage: node tools/publish-updates/app-cli.ts <private key .pem> <output folder>
 *        <android|desktop> <build number> [<platform>=<file> ...]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { publishApp } from './publish.ts';

const [keyFile, out, family, build, ...builds] = process.argv.slice(2);
const version = Number(build);
if (!keyFile || !out || (family !== 'android' && family !== 'desktop') || !(version > 0)) {
  console.error('Name the key file, the output folder, the family and the build number.');
  process.exit(2);
}

publishApp(family, version, Object.fromEntries(builds.map((pair) => pair.split('='))), out, {
  privateKey: readFileSync(keyFile, 'utf8'),
  publicKey: readFileSync(join(import.meta.dirname, '../../apps/update-key.pem'), 'utf8'),
});
