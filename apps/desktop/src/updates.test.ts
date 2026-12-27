import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packName } from '@couch-chaos/packs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { publish, publishApp, type Keys } from '../../../tools/publish-updates/publish.ts';
import { findPackages, loadNewest } from './packages.ts';
import {
  appUpdate,
  availableGames,
  checkApp,
  downloadApp,
  installGame,
  removeGame,
  setAutoUpdates,
  update,
  type UpdateSettings,
} from './updates.ts';

const newKeys = (): Keys =>
  generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
const keys = newKeys();

let folder: string;
let served: string;
let asked: string[];
let joined: boolean;

/** Writes one folder per package, as tools/build-packages does. */
function build(into: string, version: number, over: { shell?: number; host?: string } = {}) {
  const write = (id: string, files: Record<string, string>) => {
    mkdirSync(join(into, id, 'web'), { recursive: true });
    const manifest = { id, version, shell: over.shell ?? 1, content: 1 };
    for (const [name, data] of Object.entries({
      ...files,
      'manifest.json': JSON.stringify(manifest),
    })) {
      writeFileSync(join(into, id, name), data);
    }
  };
  write('content', {
    'web/index.html': `page ${version}`,
    'host.js': over.host ?? `// ${version}`,
  });
  write('quiz', { 'rules.js': '', 'content.json': '[]' });
}

function release(version: number, over: Parameters<typeof build>[2] = {}, signedWith = keys) {
  const sources = join(folder, `sources-${version}`);
  build(sources, version, over);
  rmSync(served, { recursive: true, force: true });
  return publish(sources, served, version, {
    privateKey: signedWith.privateKey,
    publicKey: signedWith.publicKey,
  });
}

const builtIn = () => join(folder, 'built-in');
const store = () => join(folder, 'store');

const settings = (): UpdateSettings => ({
  url: 'https://updates.test/',
  publicKey: keys.publicKey,
  builtIn: builtIn(),
  store: store(),
  idle: () => !joined,
  now: () => 1_000_000_000,
  fetch: (url) => {
    asked.push(url);
    const name = url.slice('https://updates.test/'.length);
    return Promise.resolve(new Response(readFileSync(join(served, name))));
  },
});

/** The page that would be served, after whatever `start` accepts. */
const page = (start: (host: string) => void = () => {}) =>
  loadNewest(findPackages(builtIn(), { path: store(), publicKey: keys.publicKey }), (loaded) => {
    start(loaded.scripts.host);
    return loaded.pages.get('/')!.toString();
  });

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'couch-chaos-updates-'));
  served = join(folder, 'served');
  asked = [];
  joined = false;
  build(builtIn(), 1);
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

describe('looking for updates', () => {
  it('downloads newer versions of what is installed, and uses them', async () => {
    release(2);
    expect(await update(settings())).toBe('updated');
    expect(page()).toBe('page 2');
    expect(await update(settings())).toBe('not-due');
    expect(await update(settings(), { force: true })).toBe('up-to-date');
  });

  it('offers a new game, downloads it on request and removes it again', async () => {
    release(2);
    build(join(folder, 'sources-3'), 3);
    // The same release with one game more.
    rmSync(served, { recursive: true, force: true });
    mkdirSync(join(folder, 'sources-3', 'extra'), { recursive: true });
    const manifest = { id: 'extra', version: 3, shell: 1, content: 1, names: { en: 'Extra' } };
    const extra = join(folder, 'sources-3', 'extra');
    writeFileSync(join(extra, 'manifest.json'), JSON.stringify(manifest));
    writeFileSync(join(extra, 'rules.js'), '');
    writeFileSync(join(extra, 'content.json'), '[]');
    publish(join(folder, 'sources-3'), served, 3, keys);

    await update(settings());
    expect(availableGames(settings()).map((game) => game.names['en'])).toEqual(['Extra']);
    const games = () =>
      loadNewest(findPackages(builtIn(), { path: store(), publicKey: keys.publicKey }), (loaded) =>
        loaded.scripts.games.map(({ id, removable }) => [id, removable]),
      );
    expect(games()).toEqual([['quiz', false]]);

    expect(await installGame(settings(), 'extra')).toBe('updated');
    expect(games()).toEqual([
      ['extra', true],
      ['quiz', false],
    ]);
    expect(availableGames(settings())).toEqual([]);
    expect(removeGame(settings(), 'quiz')).toBe(false);
    expect(removeGame(settings(), 'extra')).toBe(true);
    expect(games()).toEqual([['quiz', false]]);
  });

  it('does not look by itself when that is off', async () => {
    release(2);
    setAutoUpdates(store(), false);
    expect(await update(settings())).toBe('not-due');
    expect(asked).toEqual([]);
    expect(await update(settings(), { force: true })).toBe('updated');
  });

  it('asks for nothing while someone has joined', async () => {
    release(2);
    joined = true;
    expect(await update(settings())).toBe('busy');
    expect(asked).toEqual([]);
  });

  it('refuses a list signed with another key', async () => {
    const other = newKeys();
    release(2, {}, other);
    expect(await update(settings())).toBe('failed');
    expect(page()).toBe('page 1');
  });

  it('refuses a list older than the last one', async () => {
    release(3);
    await update(settings());
    release(2);
    expect(await update(settings(), { force: true })).toBe('failed');
    expect(page()).toBe('page 3');
  });

  it('refuses an altered or incomplete package', async () => {
    const list = release(2);
    const name = packName(list.packages[0]!);
    const data = readFileSync(join(served, name));
    for (const bad of [data.subarray(1), Buffer.from(data).fill(0, 20, 30)]) {
      writeFileSync(join(served, name), bad);
      expect(await update(settings(), { force: true })).toBe('failed');
      expect(page()).toBe('page 1');
    }
  });

  it('leaves out what needs a newer app', async () => {
    release(2, { shell: 2 });
    expect(await update(settings())).toBe('up-to-date');
    expect(page()).toBe('page 1');
  });

  it('checks a download again on each start', async () => {
    release(2);
    await update(settings());
    writeFileSync(join(store(), 'content', '2', 'package.pack'), 'changed on disk');
    expect(page()).toBe('page 1');
  });

  it('returns to the version before when a new one does not start', async () => {
    release(2);
    await update(settings());
    release(3, { host: 'broken' });
    await update(settings(), { force: true });
    const start = (host: string) => {
      if (host === 'broken') throw new Error('does not start');
    };
    // Both downloads of the newest selection are set aside, then the one before is tried.
    expect(page(start)).toBe('page 2');
  });
});

describe('a new version of the app', () => {
  const appSettings = (platform: 'linux' | null = 'linux', build = 5): UpdateSettings => ({
    ...settings(),
    app: { build, platform },
  });
  const file = () => join(folder, 'CouchChaos.AppImage');

  function offer(version: number, signedWith = keys) {
    release(2, {}, keys);
    writeFileSync(file(), `app ${version}`);
    publishApp('desktop', version, { linux: file() }, served, signedWith);
  }

  it('is offered, downloaded and checked', async () => {
    offer(6);
    await update(appSettings());
    expect(appUpdate(appSettings())).toEqual({ version: '0.1.6', size: 5, canInstall: true });
    const result = await downloadApp(appSettings(), join(folder, 'app-update'));
    expect(result).toEqual({ file: join(folder, 'app-update', 'CouchChaos.AppImage') });
    expect(readFileSync((result as { file: string }).file, 'utf8')).toBe('app 6');
  });

  it('can be looked for alone, which downloads nothing else', async () => {
    offer(6);
    expect(await checkApp(appSettings())).toBe('updated');
    expect(appUpdate(appSettings())?.version).toBe('0.1.6');
    expect(page()).toBe('page 1');
    expect(await checkApp(appSettings('linux', 6))).toBe('up-to-date');
    offer(7, newKeys());
    expect(await checkApp(appSettings())).toBe('failed');
  });

  it('is only mentioned where the app cannot replace itself', async () => {
    offer(6);
    await update(appSettings(null));
    expect(appUpdate(appSettings(null))).toEqual({ version: '0.1.6', size: 0, canInstall: false });
    expect(await downloadApp(appSettings(null), join(folder, 'app-update'))).toBe('up-to-date');
  });

  it('is not offered if it is not newer or not ours', async () => {
    offer(5);
    await update(appSettings());
    expect(appUpdate(appSettings())).toBeUndefined();
    offer(9, newKeys());
    await update(appSettings(), { force: true });
    expect(appUpdate(appSettings())).toBeUndefined();
  });

  it('is refused when the file differs, and not fetched once someone joined', async () => {
    offer(6);
    writeFileSync(join(served, 'CouchChaos.AppImage'), 'app X');
    expect(await downloadApp(appSettings(), join(folder, 'app-update'))).toBe('failed');
    joined = true;
    expect(await downloadApp(appSettings(), join(folder, 'app-update'))).toBe('busy');
  });
});
