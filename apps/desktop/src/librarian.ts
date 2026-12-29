/** Does what the screens ask about updates and games, one thing at a time. */
import { join } from 'node:path';
import type { Library, LibraryRequest } from '@couch-chaos/protocol';
import {
  appUpdate,
  autoUpdates,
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
  type Outcome,
  type UpdateSettings,
} from './updates.ts';

export interface Librarian {
  current(): Library;
  /** Looks for updates if that is on and due. */
  start(): Promise<void>;
  handle(request: LibraryRequest): Promise<void>;
}

export function librarian(
  settings: UpdateSettings,
  events: {
    changed(library: Library): void;
    /** Other packages are installed than before. */
    installed(): Promise<void>;
    /** A newer version of the app has been downloaded to `file`. */
    appReady?(file: string): void;
  },
  /** Where a newer app is downloaded to. */
  appFolder = join(settings.store, '..', 'app-update'),
): Librarian {
  let state: Library['state'] = 'idle';
  let appCheck: NonNullable<Library['appCheck']> = 'idle';
  let working = false;
  let batch: NonNullable<Library['batch']> | null = null;
  /** The download of games that is going on. */
  let run: Run | null = null;
  /** The offers as "Download all" found them, so that they stay until the games appear. */
  let offered: Library['available'] | null = null;

  const current = (): Library => {
    const app = appUpdate(settings);
    return {
      auto: autoUpdates(settings.store),
      state,
      appCheck,
      removeAll: true,
      batch,
      download: run?.current() ?? null,
      available: offered ?? availableGames(settings),
      ...(app && { app }),
    };
  };
  const show = (next: Library['state']) => {
    state = next;
    events.changed(current());
  };

  /** Runs one task at a time. It is over before the screens hear how it ended. */
  async function alone<T>(task: () => Promise<T>, report: (result: T) => void): Promise<void> {
    if (working) return;
    working = true;
    let result: T;
    try {
      result = await task();
    } finally {
      working = false;
    }
    // A button that this enables must not be ignored when it is pressed at once.
    report(result);
  }

  const work = (during: Library['state'], task: () => Promise<Outcome>) =>
    alone(
      async () => {
        batch = null;
        show(during);
        const outcome = await task();
        const kept = outcome === 'cancelled' && run?.kept;
        run = null;
        offered = null;
        if (outcome === 'updated' || kept) await events.installed();
        return outcome;
      },
      (outcome) =>
        show(
          outcome === 'failed' || outcome === 'up-to-date' || outcome === 'cancelled'
            ? outcome
            : 'idle',
        ),
    );

  /** A download of games, which the screens can follow and cancel. */
  const fetchGames = (task: (run: Run) => Promise<Outcome>) =>
    work('downloading', () => {
      // The offers stay until the games appear.
      offered = availableGames(settings);
      return task(run!);
    });

  /** Made before the task runs, so that the screens can cancel it from the first moment. */
  const newRun = () => {
    if (!working) run = new Run(() => events.changed(current()));
  };

  const downloadAll = () => {
    newRun();
    return fetchGames(async (run) => {
      const progress = (done: number, total: number) => {
        batch = { done, total, failed: 0 };
      };
      const { outcome, failed } = await installAll(settings, progress, run);
      batch = failed ? { done: 0, total: 0, failed } : null;
      return outcome;
    });
  };

  /** Its outcome is kept apart, so that it is not mistaken for the games' own. */
  const lookForApp = () =>
    alone(
      () => {
        appCheck = 'checking';
        events.changed(current());
        return checkApp(settings);
      },
      (outcome) => {
        appCheck =
          outcome === 'failed' ? 'failed' : outcome === 'up-to-date' ? 'up-to-date' : 'idle';
        events.changed(current());
      },
    );

  return {
    current,
    // Decided now, so that screens see games on their way back.
    start: () => work(restorable(settings).length ? 'downloading' : 'idle', () => update(settings)),
    async handle(request) {
      switch (request.do) {
        case 'set-auto':
          setAutoUpdates(settings.store, request.on);
          show(state);
          return;
        case 'check':
          return work('checking', () => update(settings, { force: true }));
        case 'check-app':
          return lookForApp();
        case 'update-app':
          if (!settings.idle()) return;
          return work('downloading', async () => {
            const result = await downloadApp(settings, appFolder);
            if (typeof result === 'string') return result;
            events.appReady?.(result.file);
            return 'busy';
          });
        case 'download':
          newRun();
          return fetchGames((run) => installGame(settings, request.game, run));
        case 'cancel-download':
          // Not through the queue, which the download holds.
          run?.cancel();
          return;
        case 'download-all':
          return downloadAll();
        case 'remove':
          if (!settings.idle()) return;
          return work('idle', () =>
            Promise.resolve(removeGame(settings, request.game) ? 'updated' : 'failed'),
          );
        case 'remove-all':
          if (!settings.idle()) return;
          return work('idle', () =>
            Promise.resolve(removeAllGames(settings) ? 'updated' : 'failed'),
          );
      }
    },
  };
}
