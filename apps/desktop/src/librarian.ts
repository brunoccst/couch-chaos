/** Does what the screens ask about updates and games, one thing at a time. */
import { join } from 'node:path';
import type { Library, LibraryRequest } from '@couch-chaos/protocol';
import {
  appUpdate,
  autoUpdates,
  availableGames,
  checkApp,
  downloadApp,
  installGame,
  removeGame,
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

  const current = (): Library => {
    const app = appUpdate(settings);
    return {
      auto: autoUpdates(settings.store),
      state,
      appCheck,
      available: availableGames(settings),
      ...(app && { app }),
    };
  };
  const show = (next: Library['state']) => {
    state = next;
    events.changed(current());
  };

  async function work(during: Library['state'], task: () => Promise<Outcome>): Promise<void> {
    if (working) return;
    working = true;
    try {
      show(during);
      const outcome = await task();
      if (outcome === 'updated') await events.installed();
      show(outcome === 'failed' ? 'failed' : outcome === 'up-to-date' ? 'up-to-date' : 'idle');
    } finally {
      working = false;
    }
  }

  /** Its outcome is kept apart, so that it is not mistaken for the games' own. */
  async function lookForApp(): Promise<void> {
    if (working) return;
    working = true;
    try {
      appCheck = 'checking';
      events.changed(current());
      const outcome = await checkApp(settings);
      appCheck = outcome === 'failed' ? 'failed' : outcome === 'up-to-date' ? 'up-to-date' : 'idle';
      events.changed(current());
    } finally {
      working = false;
    }
  }

  return {
    current,
    start: () => work('idle', () => update(settings)),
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
          return work('downloading', () => installGame(settings, request.game));
        case 'remove':
          if (!settings.idle()) return;
          return work('idle', () =>
            Promise.resolve(removeGame(settings, request.game) ? 'updated' : 'failed'),
          );
      }
    },
  };
}
