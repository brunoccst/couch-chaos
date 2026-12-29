/**
 * Finds the packages that came with the app and those downloaded since, and loads the newest
 * ones that work. A download that fails to start is set aside for the version before it.
 */
import { createHash, verify } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { gunzipSync } from 'node:zlib';
import {
  CONTENT_ID,
  gamePath,
  isSafeName,
  MANIFEST_FILE,
  parseList,
  parseManifest,
  select,
  type Candidate,
  type Listed,
  type Selection,
  type SignedList,
  type UpdateList,
} from '@couch-chaos/packs';
import type { Scripts } from './script-host.ts';

export type Files = Map<string, Buffer>;

/** Where one version of a package's files come from. */
export interface Source {
  builtIn: boolean;
  /** All files by name, such as `web/index.html`. Throws if they are not what was published. */
  files(): Files;
}

/** The names inside a downloaded version's folder. */
export const PACK_FILE = 'package.pack';
export const SIGNED_FILE = 'list.json';

/** The list inside a signed file, or null if the signature is not ours. */
export const verifyList = (signed: string, publicKey: string): UpdateList | null =>
  verifySigned(signed, publicKey, parseList);

/** What a signed file holds, or null if the signature is not ours. */
export function verifySigned<T>(
  signed: string,
  publicKey: string,
  parse: (text: string) => T | null,
): T | null {
  try {
    const { list, signature } = JSON.parse(signed) as SignedList;
    const ok = verify('sha256', Buffer.from(list), publicKey, Buffer.from(signature, 'base64'));
    return ok ? parse(list) : null;
  } catch {
    return null;
  }
}

/** The files in a package file, after checking it against its entry in the list. */
export function unpack(pack: Buffer, entry: Listed): Files {
  if (createHash('sha256').update(pack).digest('hex') !== entry.sha256) {
    throw new Error(`${entry.id} ${entry.version} is not the file that was published.`);
  }
  const { files } = JSON.parse(gunzipSync(pack).toString('utf8')) as {
    files: Record<string, string>;
  };
  return new Map(
    Object.entries(files).map(([name, data]) => {
      if (!isSafeName(name)) throw new Error(`Bad file name in ${entry.id}: ${name}`);
      return [name, Buffer.from(data, 'base64')];
    }),
  );
}

const folders = (path: string): string[] =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(path, entry.name))
    : [];

function readFolder(root: string): Files {
  return new Map(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const file = join(entry.parentPath, entry.name);
        return [relative(root, file).split(sep).join('/'), readFileSync(file)];
      }),
  );
}

function builtInPackage(path: string): Candidate<Source>[] {
  try {
    const manifest = parseManifest(readFileSync(join(path, MANIFEST_FILE), 'utf8'));
    return manifest ? [{ manifest, where: { builtIn: true, files: () => readFolder(path) } }] : [];
  } catch {
    return [];
  }
}

/** A download is listed only if the list beside it is signed and names it. */
function downloadedPackage(path: string, publicKey: string): Candidate<Source>[] {
  try {
    const list = verifyList(readFileSync(join(path, SIGNED_FILE), 'utf8'), publicKey);
    const [id, version] = path.split(sep).slice(-2);
    const entry = list?.packages.find(
      (listed) => listed.id === id && String(listed.version) === version,
    );
    if (!entry || !existsSync(join(path, PACK_FILE))) return [];
    const files = () => unpack(readFileSync(join(path, PACK_FILE)), entry);
    return [{ manifest: entry, where: { builtIn: false, files } }];
  } catch {
    return [];
  }
}

export interface Downloaded {
  /** Holds one folder per package, with a folder for each version in it. */
  path: string;
  publicKey: string;
}

/** `builtIn` holds one folder per package. Downloads come first, to win among equal versions. */
export function findPackages(builtIn: string, downloaded?: Downloaded): Candidate<Source>[] {
  const later = downloaded
    ? folders(downloaded.path)
        .flatMap(folders)
        .flatMap((path) => downloadedPackage(path, downloaded.publicKey))
    : [];
  return [...later, ...folders(builtIn).flatMap(builtInPackage)];
}

export interface Loaded {
  /** Everything the server serves, by address. */
  pages: Files;
  scripts: Scripts;
  /** The text of each game's content file. */
  content: Record<string, string>;
  /** The version of the pages that every screen is made of. */
  pagesVersion: number;
}

function open({ content, games }: Selection<Source>, builtIn: ReadonlySet<string>): Loaded {
  const file = (files: Files, name: string): Buffer => {
    const found = files.get(name);
    if (!found) throw new Error(`A package has no ${name}.`);
    return found;
  };
  const shared = content.where.files();
  const pages: Files = new Map();
  for (const [name, data] of shared) {
    if (name.startsWith('web/')) pages.set(name.slice('web'.length), data);
  }
  pages.set('/', file(shared, 'web/index.html'));

  const rules: string[] = [];
  const data: Record<string, string> = {};
  const listed = games.map(({ manifest, where }) => {
    const files = where.files();
    for (const [name, bytes] of files) pages.set(`${gamePath(manifest)}${name}`, bytes);
    rules.push(file(files, 'rules.js').toString('utf8'));
    data[manifest.id] = file(files, 'content.json').toString('utf8');
    return {
      id: manifest.id,
      path: gamePath(manifest),
      content: data[manifest.id]!,
      ...(manifest.names && { names: manifest.names }),
      removable: !builtIn.has(manifest.id),
    };
  });
  return {
    pages,
    scripts: { host: file(shared, 'host.js').toString('utf8'), rules, games: listed },
    content: data,
    pagesVersion: content.manifest.version,
  };
}

/**
 * Calls `start` with the newest packages, and if that throws, again without the downloads that
 * were in use, until only what came with the app is left.
 */
export function loadNewest<Result>(
  candidates: readonly Candidate<Source>[],
  start: (loaded: Loaded) => Result,
): Result {
  let remaining = [...candidates];
  const builtIn = new Set(
    candidates.filter(({ where }) => where.builtIn).map(({ manifest }) => manifest.id),
  );
  for (;;) {
    const chosen = select(remaining);
    if (!chosen) throw new Error(`No usable ${CONTENT_ID}.`);
    try {
      return start(open(chosen, builtIn));
    } catch (error) {
      const downloads = [chosen.content, ...chosen.games].filter((used) => !used.where.builtIn);
      if (!downloads.length) throw error;
      console.error('A downloaded package did not start.', error);
      remaining = remaining.filter((candidate) => !downloads.includes(candidate));
    }
  }
}
