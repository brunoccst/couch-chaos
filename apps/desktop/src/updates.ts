/**
 * The only part of the desktop app that reaches the internet: it asks this project's releases
 * on GitHub for newer packages. It runs only while nobody has joined, sends nothing about the
 * host, and keeps only what is signed with the project's key.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  appListFile,
  appVersion,
  CONTENT_ID,
  FIRST_GAMES,
  LIST_FILE,
  packName,
  parseAppList,
  SHELL_API,
  type AppList,
  type AppPlatform,
  type Candidate,
  type Listed,
  type UpdateList,
} from '@couch-chaos/packs';
import type { Download, Library } from '@couch-chaos/protocol';
import {
  findPackages,
  PACK_FILE,
  SIGNED_FILE,
  unpack,
  verifyList,
  verifySigned,
  type Source,
} from './packages.ts';

export const UPDATES_URL = 'https://github.com/brunoccst/couch-chaos/releases/download/updates/';

const MAX_LIST_BYTES = 256 * 1024;
const MAX_PACK_BYTES = 64 * 1024 * 1024;
const MAX_APP_BYTES = 512 * 1024 * 1024;
const TIMEOUT_MS = 60_000;
/** A new version of the app is large, and home connections can be slow. */
const APP_TIMEOUT_MS = 30 * 60_000;
const SAVED_APP_FILE = 'app.json';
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
  /** True if an app that carried games has run on this host before. */
  upgraded?: boolean;
  now?(): number;
  /** The installed app. Left out where it is not looked after, as in development. */
  app?: {
    build: number;
    /** Null where the app cannot replace itself. */
    platform: AppPlatform | null;
  };
}

export type Outcome = 'updated' | 'up-to-date' | 'busy' | 'failed' | 'not-due' | 'cancelled';

/** How often the screens hear how far a download has come. */
const PROGRESS_MS = 250;

/** One run of downloading games, which can be watched and cancelled. */
export class Run {
  private readonly abort = new AbortController();
  private readonly changed: (progress: Download) => void;
  private progress: Download = {
    game: null,
    done: 0,
    total: 0,
    received: 0,
    size: 0,
    finished: [],
  };
  /** Bytes of the packages that are over, and of the one being fetched. */
  private over = 0;
  private part = 0;
  private told = 0;
  /** How many packages were stored. A cancelled run keeps them. */
  kept = 0;

  constructor(changed: (progress: Download) => void = () => {}) {
    this.changed = changed;
  }

  get signal(): AbortSignal {
    return this.abort.signal;
  }

  current(): Download {
    return this.progress;
  }

  cancel(): void {
    this.abort.abort();
  }

  /** What the run is going to fetch. */
  plan(entries: readonly Listed[], games: number): void {
    const size = entries.reduce((sum, entry) => sum + entry.size, 0);
    this.tell({ size, total: games });
  }

  /** `game` is null for a newer version of what is installed already. */
  begin(game: string | null): void {
    this.part = 0;
    this.tell({ game, done: this.progress.done + (game === null ? 0 : 1) });
  }

  add(bytes: number): void {
    this.part += bytes;
    if (Date.now() - this.told >= PROGRESS_MS) this.tell({});
  }

  /** One that failed counts as over too, so that the bar never goes back. */
  end(entry: Listed, stored: boolean): void {
    this.over += entry.size;
    this.part = 0;
    if (stored) this.kept += 1;
    const { game, finished } = this.progress;
    this.tell(stored && game !== null ? { finished: [...finished, game] } : {});
  }

  private tell(next: Partial<Download>): void {
    this.told = Date.now();
    const received = this.over + this.part;
    const { size } = { ...this.progress, ...next };
    this.progress = { ...this.progress, ...next, received: Math.min(received, size) };
    this.changed(this.progress);
  }
}

const SAVED_LIST_FILE = 'list.json';

interface State {
  /** The newest list that was accepted. */
  issued: number;
  checkedAt: number;
  /** Whether the app looks for updates by itself. */
  auto: boolean;
  /** Games to fetch again after updating from an app that carried them. Unset until decided. */
  restore?: string[];
}

function readState(store: string): State {
  try {
    const { issued, checkedAt, auto, restore } = JSON.parse(
      readFileSync(join(store, STATE_FILE), 'utf8'),
    ) as State;
    return {
      issued: Number(issued) || 0,
      checkedAt: Number(checkedAt) || 0,
      auto: auto !== false,
      ...(Array.isArray(restore) && { restore }),
    };
  } catch {
    return { issued: 0, checkedAt: 0, auto: true };
  }
}

function writeState(store: string, state: State): void {
  mkdirSync(store, { recursive: true });
  writeFileSync(join(store, STATE_FILE), JSON.stringify(state));
}

class Busy extends Error {}
class Cancelled extends Error {}

async function download(
  settings: UpdateSettings,
  name: string,
  limit: number,
  timeoutMs = TIMEOUT_MS,
  run?: Run,
): Promise<Buffer> {
  if (run?.signal.aborted) throw new Cancelled();
  const abort = new AbortController();
  const cancel = () => abort.abort();
  run?.signal.addEventListener('abort', cancel);
  const timeout = setTimeout(() => abort.abort(), timeoutMs);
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
      if (run?.signal.aborted) throw new Cancelled();
      size += part.length;
      run?.add(part.length);
      if (size > limit) throw new Error(`${name} is too large.`);
      parts.push(part);
    }
    return Buffer.concat(parts);
  } catch (error) {
    if (run?.signal.aborted) throw new Cancelled();
    if (!settings.idle()) throw new Busy();
    throw error;
  } finally {
    clearTimeout(timeout);
    clearInterval(watch);
    run?.signal.removeEventListener('abort', cancel);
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

/** Fetches the list of updates, and keeps it if it is ours and not older than the last. */
async function fetchList(
  settings: UpdateSettings,
  run?: Run,
): Promise<{ signed: string; list: UpdateList }> {
  const data = await download(settings, LIST_FILE, MAX_LIST_BYTES, TIMEOUT_MS, run);
  const signed = data.toString('utf8');
  const list = verifyList(signed, settings.publicKey);
  if (!list) throw new Error('The list of updates is not signed with the right key.');
  const state = readState(settings.store);
  if (list.issued < state.issued) throw new Error('The list of updates is older than the last.');
  writeState(settings.store, { ...state, issued: list.issued });
  writeFileSync(join(settings.store, SAVED_LIST_FILE), signed);
  return { signed, list };
}

/** Downloads one package and puts it beside the list that names it. */
async function keep(
  settings: UpdateSettings,
  signed: string,
  entry: Listed,
  run?: Run,
): Promise<void> {
  const data = await download(settings, packName(entry), MAX_PACK_BYTES, TIMEOUT_MS, run);
  if (data.length !== entry.size) throw new Error(`${entry.id} is incomplete.`);
  unpack(data, entry);
  // Written aside and moved, so that a version is either complete or not there.
  const target = join(settings.store, entry.id, String(entry.version));
  const partial = `${target}.partial`;
  rmSync(partial, { recursive: true, force: true });
  mkdirSync(partial, { recursive: true });
  writeFileSync(join(partial, PACK_FILE), data);
  writeFileSync(join(partial, SIGNED_FILE), signed);
  rmSync(target, { recursive: true, force: true });
  renameSync(partial, target);
}

/** Fetches the list of app versions, and keeps it if it is ours. */
async function fetchAppList(settings: UpdateSettings): Promise<AppList> {
  const data = await download(settings, appListFile('desktop'), MAX_LIST_BYTES);
  const signed = data.toString('utf8');
  const list = verifySigned(signed, settings.publicKey, parseAppList);
  if (!list) throw new Error('The list of app versions is not signed with the right key.');
  mkdirSync(settings.store, { recursive: true });
  writeFileSync(join(settings.store, SAVED_APP_FILE), signed);
  return list;
}

/** The newer app that the last list offered, if any. */
export function appUpdate(settings: UpdateSettings): Library['app'] {
  const { app } = settings;
  if (!app) return undefined;
  let list: AppList | null = null;
  try {
    const signed = readFileSync(join(settings.store, SAVED_APP_FILE), 'utf8');
    list = verifySigned(signed, settings.publicKey, parseAppList);
  } catch {
    // Nothing has been fetched yet.
  }
  if (!list || list.version <= app.build) return undefined;
  const file = app.platform ? list.files[app.platform] : undefined;
  return { version: appVersion(list.version), size: file?.size ?? 0, canInstall: !!file };
}

/** Asks only whether there is a newer app, and downloads nothing else. */
export async function checkApp(settings: UpdateSettings): Promise<Outcome> {
  try {
    await fetchAppList(settings);
    return appUpdate(settings) ? 'updated' : 'up-to-date';
  } catch (error) {
    return report(error);
  }
}

/** Downloads the newer app into `folder` and returns its path, or why there is none. */
export async function downloadApp(
  settings: UpdateSettings,
  folder: string,
): Promise<{ file: string } | Outcome> {
  try {
    const list = await fetchAppList(settings);
    const { build, platform } = settings.app ?? { build: 0, platform: null };
    const entry = platform ? list.files[platform] : undefined;
    if (!entry || list.version <= build) return 'up-to-date';
    const data = await download(settings, entry.name, MAX_APP_BYTES, APP_TIMEOUT_MS);
    const sha256 = createHash('sha256').update(data).digest('hex');
    if (data.length !== entry.size || sha256 !== entry.sha256) {
      throw new Error(`${entry.name} is not the file that was published.`);
    }
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const file = join(folder, entry.name);
    writeFileSync(file, data);
    return { file };
  } catch (error) {
    return report(error);
  }
}

const installedPackages = (settings: UpdateSettings) =>
  findPackages(settings.builtIn, { path: settings.store, publicKey: settings.publicKey });

function report(error: unknown): Outcome {
  if (error instanceof Busy) return 'busy';
  if (error instanceof Cancelled) return 'cancelled';
  console.error('Looking for updates failed.', error);
  return 'failed';
}

/**
 * The games this host is still to get back, after updating from an app that carried them.
 * The first call decides which those are, so it comes before anything else is downloaded.
 */
export function restorable(settings: UpdateSettings): string[] {
  const state = readState(settings.store);
  const installed = new Set(installedPackages(settings).map(({ manifest }) => manifest.id));
  const wantedBack = state.restore ?? (settings.upgraded ? FIRST_GAMES : []);
  const missing = wantedBack.filter((id) => !installed.has(id));
  if (!state.restore || missing.length !== state.restore.length) {
    writeState(settings.store, { ...state, restore: missing });
  }
  return missing;
}

/**
 * Downloads each of these packages, going on past one that fails. Returns how many did.
 * Someone who joins ends it, and so does Cancel.
 */
async function keepEach(
  settings: UpdateSettings,
  signed: string,
  entries: readonly Listed[],
  starting: (number: number, id: string) => void = () => {},
  run?: Run,
): Promise<number> {
  let failed = 0;
  for (const [index, entry] of entries.entries()) {
    starting(index + 1, entry.id);
    try {
      await keep(settings, signed, entry, run);
      run?.end(entry, true);
    } catch (error) {
      if (error instanceof Busy || error instanceof Cancelled) throw error;
      report(error);
      failed += 1;
      run?.end(entry, false);
    }
  }
  return failed;
}

/** The listed games that are not installed and that this app can run. */
function missingGames(settings: UpdateSettings, listed: readonly Listed[]): Listed[] {
  const installed = new Set(installedPackages(settings).map(({ manifest }) => manifest.id));
  return listed.filter(
    ({ id, shell }) => id !== CONTENT_ID && !installed.has(id) && shell <= SHELL_API,
  );
}

/** Looks for newer versions of the installed packages and downloads them. */
export async function update(settings: UpdateSettings, { force = false } = {}): Promise<Outcome> {
  const now = settings.now?.() ?? Date.now();
  const back = restorable(settings);
  const { auto, checkedAt } = readState(settings.store);
  const due = auto && !(now - checkedAt < DAY_MS && now >= checkedAt);
  // Games that are to come back are tried at every start, until they are there.
  if (!force && !due && !back.length) return 'not-due';
  try {
    const { signed, list } = await fetchList(settings);
    const missing = wanted(installedPackages(settings), list.packages);
    for (const entry of missing) await keep(settings, signed, entry);
    const returning = missingGames(settings, list.packages).filter(({ id }) => back.includes(id));
    const failed = await keepEach(settings, signed, returning);
    const returned = returning.length - failed;
    restorable(settings);
    if (settings.app) {
      // Its own list, and the packages are in place whether or not it can be read.
      await fetchAppList(settings).catch(report);
    }
    writeState(settings.store, { ...readState(settings.store), checkedAt: now });
    if (!missing.length && !returned) return failed ? 'failed' : 'up-to-date';
    prune(settings.store);
    return 'updated';
  } catch (error) {
    return report(error);
  }
}

/** After a cancel, what was stored before it stays. */
function stopped(settings: UpdateSettings, error: unknown, run?: Run): Outcome {
  if (error instanceof Cancelled && run?.kept) {
    restorable(settings);
    prune(settings.store);
  }
  return report(error);
}

/**
 * Downloads every game that is not installed, along with anything newer that is. `progress`
 * is told which of how many games is being fetched.
 */
export async function installAll(
  settings: UpdateSettings,
  progress: (done: number, total: number) => void = () => {},
  run?: Run,
): Promise<{ outcome: Outcome; failed: number }> {
  try {
    const { signed, list } = await fetchList(settings, run);
    const newer = wanted(installedPackages(settings), list.packages);
    const games = missingGames(settings, list.packages);
    run?.plan([...newer, ...games], games.length);
    const failedUpdates = await keepEach(settings, signed, newer, () => run?.begin(null), run);
    const failedGames = await keepEach(
      settings,
      signed,
      games,
      (number, id) => {
        progress(number, games.length);
        run?.begin(id);
      },
      run,
    );
    restorable(settings);
    const failed = failedUpdates + failedGames;
    if (newer.length + games.length === failed) {
      return { outcome: failed ? 'failed' : 'up-to-date', failed };
    }
    prune(settings.store);
    return { outcome: 'updated', failed };
  } catch (error) {
    return { outcome: stopped(settings, error, run), failed: 0 };
  }
}

/** Downloads a game that is not installed, along with anything newer that is. */
export async function installGame(
  settings: UpdateSettings,
  id: string,
  run?: Run,
): Promise<Outcome> {
  try {
    const { signed, list } = await fetchList(settings, run);
    const entry = list.packages.find((listed) => listed.id === id);
    if (!entry || id === CONTENT_ID || entry.shell > SHELL_API) {
      throw new Error(`${id} cannot be downloaded.`);
    }
    const newer = wanted(installedPackages(settings), list.packages);
    run?.plan([...newer, entry], 1);
    for (const update of newer) {
      run?.begin(null);
      await keep(settings, signed, update, run);
      run?.end(update, true);
    }
    run?.begin(id);
    await keep(settings, signed, entry, run);
    run?.end(entry, true);
    prune(settings.store);
    return 'updated';
  } catch (error) {
    return stopped(settings, error, run);
  }
}

/** Removes a downloaded game. One that came with the app stays. */
export function removeGame(settings: UpdateSettings, id: string): boolean {
  const found = installedPackages(settings).filter(({ manifest }) => manifest.id === id);
  if (!found.length || id === CONTENT_ID || found.some(({ where }) => where.builtIn)) return false;
  rmSync(join(settings.store, id), { recursive: true, force: true });
  // A removed game stays removed.
  const state = readState(settings.store);
  if (state.restore) {
    writeState(settings.store, { ...state, restore: state.restore.filter((game) => game !== id) });
  }
  return true;
}

/**
 * Removes every downloaded game at once, so that the server restarts only once. Games that came
 * with the app stay. True if any was removed.
 */
export function removeAllGames(settings: UpdateSettings): boolean {
  const ids = new Set(installedPackages(settings).map(({ manifest }) => manifest.id));
  let removed = false;
  for (const id of ids) removed = removeGame(settings, id) || removed;
  // Nothing is to come back by itself either.
  const state = readState(settings.store);
  if (state.restore) writeState(settings.store, { ...state, restore: [] });
  return removed;
}

/** The published games that are not installed, as the last list had them. */
export function availableGames(settings: UpdateSettings): Library['available'] {
  let list: UpdateList | null = null;
  try {
    const signed = readFileSync(join(settings.store, SAVED_LIST_FILE), 'utf8');
    list = verifyList(signed, settings.publicKey);
  } catch {
    // Nothing has been fetched yet.
  }
  const installed = new Set(installedPackages(settings).map(({ manifest }) => manifest.id));
  return (list?.packages ?? [])
    .filter(({ id }) => id !== CONTENT_ID && !installed.has(id))
    .map(({ id, names = {}, size, shell }) => ({
      id,
      names,
      size,
      needsNewApp: shell > SHELL_API,
    }));
}

export function autoUpdates(store: string): boolean {
  return readState(store).auto;
}

export function setAutoUpdates(store: string, auto: boolean): void {
  writeState(store, { ...readState(store), auto });
}
