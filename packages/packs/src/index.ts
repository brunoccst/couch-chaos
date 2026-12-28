/**
 * The parts of the game that can be replaced without installing the app again: the shared
 * content (pages and host script) and one package per game. The Android app follows the same
 * rules, in Packages.kt.
 */

/** What an installed app offers the packages: how it loads and calls them. */
export const SHELL_API = 1;

/**
 * The games that the apps carried before they came without any. A host who updates from such
 * an app gets them downloaded again, once. The Android app has the same list.
 */
export const FIRST_GAMES = ['bad-answers', 'suspiciously-true', 'thats-not-a-horse'];
/** What the shared content offers the games: their rules and screens. */
export const CONTENT_API = 1;

/** The id of the shared content package. Every other package is a game. */
export const CONTENT_ID = 'content';
export const MANIFEST_FILE = 'manifest.json';

export interface Manifest {
  id: string;
  /** Higher is newer. */
  version: number;
  /** The lowest SHELL_API that can load this package. */
  shell: number;
  /** For the shared content, the CONTENT_API it offers. For a game, the one it needs. */
  content: number;
  /** A game's name in each language. */
  names?: Record<string, string>;
}

/** Ids name folders and addresses, so they are kept plain. */
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isNumber = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

export function parseManifest(json: string): Manifest | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { id, version, shell, content, names } = data as Record<string, unknown>;
  if (typeof id !== 'string' || !ID.test(id)) return null;
  if (!isNumber(version) || !isNumber(shell) || !isNumber(content)) return null;
  const manifest: Manifest = { id, version, shell, content };
  if (typeof names === 'object' && names !== null) {
    const texts = Object.entries(names).filter(([, name]) => typeof name === 'string');
    manifest.names = Object.fromEntries(texts) as Record<string, string>;
  }
  return manifest;
}

export interface Candidate<Where> {
  manifest: Manifest;
  where: Where;
}

export interface Selection<Where> {
  content: Candidate<Where>;
  games: Candidate<Where>[];
}

/**
 * The newest shared content this app can load, and the newest version of each game that fits
 * it. Null if there is no usable content. Among equal versions the first one listed wins.
 */
export function select<Where>(
  candidates: readonly Candidate<Where>[],
  shellApi: number = SHELL_API,
): Selection<Where> | null {
  const usable = candidates.filter(({ manifest }) => manifest.shell <= shellApi);
  const newest = (list: readonly Candidate<Where>[]) =>
    list.reduce<Candidate<Where> | null>(
      (best, next) => (best && best.manifest.version >= next.manifest.version ? best : next),
      null,
    );
  const content = newest(usable.filter(({ manifest }) => manifest.id === CONTENT_ID));
  if (!content) return null;
  const fitting = usable.filter(
    ({ manifest }) => manifest.id !== CONTENT_ID && manifest.content === content.manifest.content,
  );
  const ids = [...new Set(fitting.map(({ manifest }) => manifest.id))].sort();
  return {
    content,
    games: ids.map((id) => newest(fitting.filter(({ manifest }) => manifest.id === id))!),
  };
}

/** Where the pages ask for a game's files. The version keeps an old copy from being reused. */
export function gamePath({ id, version }: Manifest): string {
  return `/games/${id}/${version}/`;
}

/*
 * Publishing. Each release of the updates holds one file per package and `updates.json`, the
 * signed list of them. A package file is gzipped JSON: {"files": {"web/index.html": base64}}.
 */

export const LIST_FILE = 'updates.json';

export interface Listed extends Manifest {
  /** Of the package file. */
  size: number;
  sha256: string;
}

export interface UpdateList {
  /** When the list's sources were committed, in seconds. An older list is refused. */
  issued: number;
  packages: Listed[];
}

/** `list` is the JSON text of an UpdateList, and `signature` is over exactly that text. */
export interface SignedList {
  list: string;
  /** RSA with SHA-256, in base64. */
  signature: string;
}

export const packName = ({ id, version }: Manifest): string => `${id}-${version}.pack`;

export function parseList(json: string): UpdateList | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  const { issued, packages } = (data ?? {}) as Record<string, unknown>;
  if (!isNumber(issued) || !Array.isArray(packages)) return null;
  const listed: Listed[] = [];
  for (const entry of packages) {
    const manifest = parseManifest(JSON.stringify(entry));
    const { size, sha256 } = (entry ?? {}) as Record<string, unknown>;
    if (!manifest || !isNumber(size)) return null;
    if (typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)) return null;
    listed.push({ ...manifest, size, sha256 });
  }
  return { issued, packages: listed };
}

/** A file inside a package stays inside the package. */
export function isSafeName(name: string): boolean {
  return name.split('/').every((part) => /^[\w.-]+$/.test(part) && part !== '.' && part !== '..');
}

/*
 * New versions of the installed app itself. Each system family has its own signed list, because
 * its builds are made and published on their own.
 */

export type AppFamily = 'android' | 'desktop';
export const appListFile = (family: AppFamily): string => `app-${family}.json`;

/** A file that the app can install by itself. */
export type AppPlatform = 'android' | 'windows' | 'linux';

export interface AppFile {
  name: string;
  /** In bytes. */
  size: number;
  sha256: string;
}

export interface AppList {
  /** The build number. Higher is newer. */
  version: number;
  files: Partial<Record<AppPlatform, AppFile>>;
}

/** The version people see for a build number. */
export const appVersion = (build: number): string => `0.1.${build}`;

export function parseAppList(json: string): AppList | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return null;
  }
  const { version, files } = (data ?? {}) as Record<string, unknown>;
  if (!isNumber(version) || typeof files !== 'object' || files === null) return null;
  const list: AppList = { version, files: {} };
  for (const platform of ['android', 'windows', 'linux'] as const) {
    const entry = (files as Record<string, unknown>)[platform];
    if (entry === undefined) continue;
    const { name, size, sha256 } = (entry ?? {}) as Record<string, unknown>;
    if (typeof name !== 'string' || !isSafeName(name) || name.includes('/')) return null;
    if (!isNumber(size) || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256))
      return null;
    list.files[platform] = { name, size, sha256 };
  }
  return list;
}
