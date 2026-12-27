/**
 * The only part of the desktop app that reaches the internet: it asks this project's releases
 * on GitHub for newer packages. It runs only while nobody has joined, sends nothing about the
 * host, and keeps only what is signed with the project's key.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { LIST_FILE, packName, SHELL_API, type Candidate, type Listed } from '@couch-chaos/packs';
import { findPackages, PACK_FILE, SIGNED_FILE, unpack, verifyList } from './packages.ts';
import type { Source } from './packages.ts';

export const UPDATES_URL = 'https://github.com/brunoccst/couch-chaos/releases/download/updates/';

const MAX_LIST_BYTES = 256 * 1024;
const MAX_PACK_BYTES = 64 * 1024 * 1024;
const TIMEOUT_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const STATE_FILE = 'state.json';

export interface UpdateSettings {
  /** Ends in a slash. */
  url: string;
  publicKey: string;
  builtIn: string;
  /** Where downloads are kept. */
  store: string;
  fetch(url: string, init: { signal: AbortSignal }): Promise<Response>;
  /** True while nobody has joined. Nothing is asked for otherwise. */
  idle(): boolean;
  now?(): number;
}

export type Outcome = 'updated' | 'up-to-date' | 'busy' | 'failed' | 'not-due';

interface State {
  /** The newest list that was accepted. */
  issued: number;
  checkedAt: number;
}

function readState(store: string): State {
  try {
    const { issued, checkedAt } = JSON.parse(
      readFileSync(join(store, STATE_FILE), 'utf8'),
    ) as State;
    return { issued: Number(issued) || 0, checkedAt: Number(checkedAt) || 0 };
  } catch {
    return { issued: 0, checkedAt: 0 };
  }
}

function writeState(store: string, state: State): void {
  mkdirSync(store, { recursive: true });
  writeFileSync(join(store, STATE_FILE), JSON.stringify(state));
}

class Busy extends Error {}

async function download(settings: UpdateSettings, name: string, limit: number): Promise<Buffer> {
  const abort = new AbortController();
  const timeout = setTimeout(() => abort.abort(), TIMEOUT_MS);
  // Someone who joins stops the download.
  const watch = setInterval(() => {
    if (!settings.idle()) abort.abort();
  }, 500);
  try {
    if (!settings.idle()) throw new Busy();
    const response = await settings.fetch(settings.url + name, { signal: abort.signal });
    if (!response.ok || !response.body) throw new Error(`${name}: status ${response.status}`);
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > limit) throw new Error(`${name} is too large.`);
      parts.push(part);
    }
    return Buffer.concat(parts);
  } catch (error) {
    if (!settings.idle()) throw new Busy();
    throw error;
  } finally {
    clearTimeout(timeout);
    clearInterval(watch);
  }
}

/** The installed packages that the list has something newer for. */
function wanted(installed: readonly Candidate<Source>[], listed: readonly Listed[]): Listed[] {
  return listed.filter((entry) => {
    const versions = installed
      .filter(({ manifest }) => manifest.id === entry.id)
      .map(({ manifest }) => manifest.version);
    return versions.length > 0 && entry.shell <= SHELL_API && entry.version > Math.max(...versions);
  });
}

/** Keeps the newest two downloads of each package: the one in use and the one before it. */
function prune(store: string): void {
  for (const id of readdirSync(store, { withFileTypes: true })) {
    if (!id.isDirectory()) continue;
    const versions = readdirSync(join(store, id.name))
      .sort((a, b) => Number(b) - Number(a))
      .slice(2);
    for (const version of versions) {
      rmSync(join(store, id.name, version), { recursive: true, force: true });
    }
  }
}

/** Looks for newer versions of the installed packages and downloads them. */
export async function update(settings: UpdateSettings, { force = false } = {}): Promise<Outcome> {
  const now = settings.now?.() ?? Date.now();
  const state = readState(settings.store);
  if (!force && now - state.checkedAt < DAY_MS && now >= state.checkedAt) return 'not-due';
  try {
    const signed = (await download(settings, LIST_FILE, MAX_LIST_BYTES)).toString('utf8');
    const list = verifyList(signed, settings.publicKey);
    if (!list) throw new Error('The list of updates is not signed with the right key.');
    if (list.issued < state.issued) throw new Error('The list of updates is older than the last.');

    const installed = findPackages(settings.builtIn, {
      path: settings.store,
      publicKey: settings.publicKey,
    });
    const missing = wanted(installed, list.packages);
    for (const entry of missing) {
      const data = await download(settings, packName(entry), MAX_PACK_BYTES);
      if (data.length !== entry.size) throw new Error(`${entry.id} is incomplete.`);
      unpack(data, entry);
      // Written aside and moved, so that a version is either complete or not there.
      const target = join(settings.store, entry.id, String(entry.version));
      const partial = `${target}.partial`;
      rmSync(partial, { recursive: true, force: true });
      mkdirSync(partial, { recursive: true });
      writeFileSync(join(partial, PACK_FILE), data);
      writeFileSync(join(partial, SIGNED_FILE), signed);
      if (existsSync(target)) rmSync(target, { recursive: true, force: true });
      renameSync(partial, target);
    }
    writeState(settings.store, { issued: list.issued, checkedAt: now });
    if (!missing.length) return 'up-to-date';
    prune(settings.store);
    return 'updated';
  } catch (error) {
    if (error instanceof Busy) return 'busy';
    console.error('Looking for updates failed.', error);
    return 'failed';
  }
}
