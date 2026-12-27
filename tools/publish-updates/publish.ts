/** Turns built packages into package files and a signed list of them. */
import { createHash, sign, verify } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, relative, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import {
  appListFile,
  LIST_FILE,
  MANIFEST_FILE,
  packName,
  parseManifest,
  type AppFamily,
  type AppList,
  type AppPlatform,
  type Listed,
  type SignedList,
  type UpdateList,
} from '../../packages/packs/src/index.ts';

function packFolder(folder: string): Buffer {
  const names = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
  const files = Object.fromEntries(
    names.map((name) => [name, readFileSync(join(folder, name)).toString('base64')]),
  );
  return gzipSync(JSON.stringify({ files }));
}

export interface Keys {
  privateKey: string;
  /** The half that the apps carry. The signature is checked against it before publishing. */
  publicKey: string;
}

/** Writes one package file for each folder in `packages`, and the signed list, into `out`. */
export function publish(packages: string, out: string, issued: number, keys: Keys): UpdateList {
  mkdirSync(out, { recursive: true });
  const listed = readdirSync(packages)
    .sort()
    .map((id): Listed => {
      const folder = join(packages, id);
      const manifest = parseManifest(readFileSync(join(folder, MANIFEST_FILE), 'utf8'));
      if (!manifest) throw new Error(`Bad manifest in ${folder}.`);
      const pack = packFolder(folder);
      writeFileSync(join(out, packName(manifest)), pack);
      const sha256 = createHash('sha256').update(pack).digest('hex');
      return { ...manifest, size: pack.length, sha256 };
    });
  const list: UpdateList = { issued, packages: listed };
  writeSigned(out, LIST_FILE, list, keys);
  return list;
}

function writeSigned(out: string, name: string, list: unknown, keys: Keys): void {
  const text = JSON.stringify(list);
  const signature = sign('sha256', Buffer.from(text), keys.privateKey);
  if (!verify('sha256', Buffer.from(text), keys.publicKey, signature)) {
    throw new Error('The signing key does not belong to the public key in the apps.');
  }
  const signed: SignedList = { list: text, signature: signature.toString('base64') };
  writeFileSync(join(out, name), JSON.stringify(signed));
}

/** Copies the builds of the app into `out`, with the signed list that offers them. */
export function publishApp(
  family: AppFamily,
  version: number,
  builds: Partial<Record<AppPlatform, string>>,
  out: string,
  keys: Keys,
): AppList {
  mkdirSync(out, { recursive: true });
  const list: AppList = { version, files: {} };
  for (const [platform, file] of Object.entries(builds) as [AppPlatform, string][]) {
    const data = readFileSync(file);
    const name = basename(file);
    writeFileSync(join(out, name), data);
    const sha256 = createHash('sha256').update(data).digest('hex');
    list.files[platform] = { name, size: data.length, sha256 };
  }
  writeSigned(out, appListFile(family), list, keys);
  return list;
}
