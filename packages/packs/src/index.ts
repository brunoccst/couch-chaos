/**
 * The parts of the game that can be replaced without installing the app again: the shared
 * content (pages and host script) and one package per game. The Android app follows the same
 * rules, in Packages.kt.
 */

/** What an installed app offers the packages: how it loads and calls them. */
export const SHELL_API = 1;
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
  const { id, version, shell, content } = data as Record<string, unknown>;
  if (typeof id !== 'string' || !ID.test(id)) return null;
  if (!isNumber(version) || !isNumber(shell) || !isNumber(content)) return null;
  return { id, version, shell, content };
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
