import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
  installAll,
  installGame,
  removeAllGames,
  removeGame,
  restorable,
  Run,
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

    // All at once: the game that came with the app stays.
    expect(await installGame(settings(), 'extra')).toBe('updated');
    expect(removeAllGames(settings())).toBe(true);
    expect(games()).toEqual([['quiz', false]]);
    expect(availableGames(settings()).map((game) => game.id)).toEqual(['extra']);
    expect(removeAllGames(settings())).toBe(false);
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

describe('a host without games', () => {
  /** Publishes the content and these games, and leaves the app with the content alone. */
  function games(...ids: string[]) {
    const sources = join(folder, 'sources');
    build(sources, 2);
    rmSync(join(sources, 'quiz'), { recursive: true });
    for (const id of ids) {
      mkdirSync(join(sources, id));
      const manifest = { id, version: 2, shell: 1, content: 1 };
      writeFileSync(join(sources, id, 'manifest.json'), JSON.stringify(manifest));
      writeFileSync(join(sources, id, 'rules.js'), '');
      writeFileSync(join(sources, id, 'content.json'), '[]');
    }
    publish(sources, served, 2, keys);
    rmSync(join(builtIn(), 'quiz'), { recursive: true });
  }
  const installed = () =>
    loadNewest(findPackages(builtIn(), { path: store(), publicKey: keys.publicKey }), (loaded) =>
      loaded.scripts.games.map(({ id }) => id),
    );
  const failing = (name: string): UpdateSettings => {
    const all = settings();
    return {
      ...all,
      fetch: (url, init) =>
        url.includes(name) ? Promise.reject(new Error('offline')) : all.fetch(url, init),
    };
  };

  it('starts with none', () => {
    games('one');
    expect(installed()).toEqual([]);
    expect(restorable(settings())).toEqual([]);
  });

  it('downloads them all, going on past one that fails', async () => {
    games('one', 'three', 'two');
    const seen: number[][] = [];
    expect(await installAll(failing('three'), (done, total) => seen.push([done, total]))).toEqual({
      outcome: 'updated',
      failed: 1,
    });
    expect(seen).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);
    expect(installed()).toEqual(['one', 'two']);
    expect(await installAll(settings())).toEqual({ outcome: 'updated', failed: 0 });
    expect(installed()).toEqual(['one', 'three', 'two']);
  });

  it('stops when someone joins, and keeps what is done', async () => {
    games('one', 'two');
    expect(
      await installAll(settings(), (done) => {
        joined = done === 2;
      }),
    ).toEqual({ outcome: 'busy', failed: 0 });
    expect(installed()).toEqual(['one']);
  });

  it('gets the games back that the app before carried, once', async () => {
    games('bad-answers', 'suspiciously-true', 'thats-not-a-horse', 'other');
    const upgraded = (name = 'nothing') => ({ ...failing(name), upgraded: true });
    // Looking is off and was done moments ago, and the games are fetched all the same.
    setAutoUpdates(store(), false);
    expect(await update(upgraded('updates.json'))).toBe('failed');
    expect(await update(upgraded('suspiciously'))).toBe('updated');
    expect(restorable(upgraded())).toEqual(['suspiciously-true']);
    expect(await update(upgraded())).toBe('updated');
    expect(installed()).toEqual(['bad-answers', 'suspiciously-true', 'thats-not-a-horse']);
    expect(await update(upgraded())).toBe('not-due');
    removeGame(upgraded(), 'bad-answers');
    expect(await update(upgraded())).toBe('not-due');
  });

  it('does not bring back anything after all were removed', async () => {
    release(2);
    const upgraded = () => ({ ...settings(), upgraded: true });
    restorable(upgraded());
    removeAllGames(upgraded());
    expect(restorable(upgraded())).toEqual([]);
  });

  it('does not bring back a game removed before the others arrived', async () => {
    games('bad-answers', 'suspiciously-true', 'thats-not-a-horse');
    const upgraded = { ...failing('suspiciously'), upgraded: true };
    await update(upgraded);
    removeGame(upgraded, 'bad-answers');
    expect(restorable(upgraded)).toEqual(['suspiciously-true']);
  });
});

describe('cancelling a download', () => {
  const GAMES = ['one', 'two', 'three', 'four', 'five'];

  /** A release with five games that this host lacks. */
  function offer() {
    const sources = join(folder, 'sources-2');
    build(sources, 2);
    for (const id of GAMES) {
      const game = join(sources, id);
      mkdirSync(game, { recursive: true });
      const manifest = { id, version: 2, shell: 1, content: 1 };
      writeFileSync(join(game, 'manifest.json'), JSON.stringify(manifest));
      writeFileSync(join(game, 'rules.js'), '');
      writeFileSync(join(game, 'content.json'), '[]');
    }
    rmSync(served, { recursive: true, force: true });
    publish(sources, served, 2, keys);
  }

  const installed = () =>
    findPackages(builtIn(), { path: store(), publicKey: keys.publicKey })
      .map(({ manifest }) => manifest.id)
      .filter((id) => GAMES.includes(id))
      .sort();
  const partial = () =>
    readdirSync(store(), { recursive: true }).filter((name) => String(name).includes('.partial'));

  it('keeps the games already finished, says how far it came, and can be done again', async () => {
    offer();
    const order: string[] = [];
    const run: Run = new Run((progress) => {
      if (progress.game && !order.includes(progress.game)) order.push(progress.game);
      if (progress.done === 3) run.cancel();
    });
    const result = await installAll(settings(), undefined, run);
    expect(result).toEqual({ outcome: 'cancelled', failed: 0 });
    expect(installed()).toEqual(order.slice(0, 2).sort());
    // The content and the quiz, which were newer, and two games.
    expect(run.kept).toBe(4);
    expect(run.current().finished).toEqual(order.slice(0, 2));
    expect(run.current().received).toBeLessThan(run.current().size);
    expect(partial()).toEqual([]);

    const again = new Run();
    expect((await installAll(settings(), undefined, again)).outcome).toBe('updated');
    expect(installed()).toEqual([...GAMES].sort());
    expect(again.current().received).toBe(again.current().size);
    expect(again.current().total).toBe(3);
  });

  it('keeps nothing of the one game it was fetching', async () => {
    offer();
    const run: Run = new Run((progress) => {
      if (progress.game === 'one') run.cancel();
    });
    expect(await installGame(settings(), 'one', run)).toBe('cancelled');
    expect(installed()).toEqual([]);
    expect(partial()).toEqual([]);
  });

  it('leaves a server that has stopped answering at once', async () => {
    offer();
    const run = new Run();
    const stalled: UpdateSettings = {
      ...settings(),
      fetch: (_, { signal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    };
    const result = installGame(stalled, 'one', run);
    setTimeout(() => run.cancel(), 20);
    expect(await result).toBe('cancelled');
  });
});
