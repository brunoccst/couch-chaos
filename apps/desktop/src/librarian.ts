/** Does what the screens ask about updates and games, one thing at a time. */
import type { Library, LibraryRequest } from '@couch-chaos/protocol';
import {
  autoUpdates,
  availableGames,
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
  },
): Librarian {
  let state: Library['state'] = 'idle';
  let working = false;

  const current = (): Library => ({
    auto: autoUpdates(settings.store),
    state,
    available: availableGames(settings),
  });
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
