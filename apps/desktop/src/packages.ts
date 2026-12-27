/**
 * Finds the packages that came with the app and those downloaded since, and loads the newest
 * ones that work. A download that fails to start is set aside for the version before it.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CONTENT_ID,
  gamePath,
  MANIFEST_FILE,
  parseManifest,
  select,
  type Candidate,
  type Selection,
} from '@couch-chaos/packs';
import type { Scripts } from './script-host.ts';

/** Where one package's files are. */
export interface Folder {
  path: string;
  builtIn: boolean;
}

function read(path: string, builtIn: boolean): Candidate<Folder>[] {
  try {
    const manifest = parseManifest(readFileSync(join(path, MANIFEST_FILE), 'utf8'));
    return manifest ? [{ manifest, where: { path, builtIn } }] : [];
  } catch {
    return [];
  }
}

const folders = (path: string): string[] =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => join(path, entry.name))
    : [];

/**
 * `builtIn` holds one folder per package. `downloaded` holds one per package too, with a
 * folder for each version in it.
 */
export function findPackages(builtIn: string, downloaded?: string): Candidate<Folder>[] {
  const later = downloaded ? folders(downloaded).flatMap(folders) : [];
  return [
    ...later.flatMap((path) => read(path, false)),
    ...folders(builtIn).flatMap((path) => read(path, true)),
  ];
}

export interface Loaded {
  webRoot: string;
  /** Address prefixes and the folders served under them. */
  mounts: Record<string, string>;
  scripts: Scripts;
  /** The text of each game's content file. */
  content: Record<string, string>;
}

function open({ content, games }: Selection<Folder>): Loaded {
  const file = (folder: Folder, name: string) => readFileSync(join(folder.path, name), 'utf8');
  const data = Object.fromEntries(
    games.map(({ manifest, where }) => [manifest.id, file(where, 'content.json')]),
  );
  return {
    webRoot: join(content.where.path, 'web'),
    mounts: Object.fromEntries(games.map((game) => [gamePath(game.manifest), game.where.path])),
    scripts: {
      host: file(content.where, 'host.js'),
      rules: games.map(({ where }) => file(where, 'rules.js')),
      games: games.map(({ manifest }) => ({
        id: manifest.id,
        path: gamePath(manifest),
        content: data[manifest.id]!,
      })),
    },
    content: data,
  };
}

/**
 * Calls `start` with the newest packages, and if that throws, again without the downloads that
 * were in use, until only what came with the app is left.
 */
export function loadNewest<Result>(
  candidates: readonly Candidate<Folder>[],
  start: (loaded: Loaded) => Result,
): Result {
  let remaining = [...candidates];
  for (;;) {
    const chosen = select(remaining);
    if (!chosen || !chosen.games.length) throw new Error(`No usable ${CONTENT_ID} and game.`);
    try {
      return start(open(chosen));
    } catch (error) {
      const downloads = [chosen.content, ...chosen.games].filter((used) => !used.where.builtIn);
      if (!downloads.length) throw error;
      console.error('A downloaded package did not start.', error);
      remaining = remaining.filter((candidate) => !downloads.includes(candidate));
    }
  }
}
