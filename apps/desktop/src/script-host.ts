/**
 * Runs the host script and the games' rules scripts, as the Android app does, and keeps their
 * timers. The scripts get a context of their own, with none of Node's objects in it.
 */
import { randomBytes } from 'node:crypto';
import { createContext, runInContext } from 'node:vm';
import type {
  Library,
  LibraryRequest,
  LobbySettings,
  ShellEvent,
  ShellGame,
  ShellOutput,
} from '@couch-chaos/android-host';
import type { ContentResult } from '@couch-chaos/core';
import type { HostFactory, ServedHost } from './server.ts';

/** The most a single event can use: new seats, the prompt draw and the shuffled answers. */
const SECRETS_PER_CALL = 64;

export interface Scripts {
  host: string;
  rules: readonly string[];
  games: readonly ShellGame[];
}

/** What the app brings to the host, and what the host asks of it. */
export interface Start {
  /** From the host before, if this one replaces it. */
  settings?: LobbySettings;
  library?: Library;
  onRequest?(request: LibraryRequest): void;
}

export interface ScriptHost extends ServedHost {
  /** What is chosen in the lobby. */
  settings(): LobbySettings;
  setLibrary(library: Library): void;
  /** Replaces the content that the host may edit. Null goes back to what came with the game. */
  useContent(json: string | null): ContentResult;
  /** The texts for the app's own dialogs, in the game's language. */
  texts(): ShellOutput['texts'];
}

export function scriptHost(scripts: Scripts, start: Start = {}): HostFactory<ScriptHost> {
  return (ports) => {
    const context = createContext({});
    runInContext(scripts.host, context);
    for (const rules of scripts.rules) runInContext(rules, context);
    const bridge = runInContext('couchChaos', context) as (input: string) => string;

    let timer: NodeJS.Timeout | undefined;
    let last: ShellOutput;

    function send(event: ShellEvent): ShellOutput {
      const secrets = Array.from({ length: SECRETS_PER_CALL }, () =>
        randomBytes(16).toString('hex'),
      );
      const output = JSON.parse(
        bridge(JSON.stringify({ event, now: performance.now(), secrets })),
      ) as ShellOutput;
      last = output;
      if (output.wakeAt !== undefined) {
        clearTimeout(timer);
        if (output.wakeAt !== null) {
          // One millisecond late rather than early, so that the deadline has passed.
          const delay = output.wakeAt - performance.now() + 1;
          timer = setTimeout(() => send({ type: 'wake' }), delay);
        }
      }
      for (const { id, message } of output.actions) {
        if (message === undefined) ports.close(id);
        else ports.send(id, message);
      }
      for (const request of output.requests) {
        // After this event is done, so that the app can answer with another.
        queueMicrotask(() => start.onRequest?.(request));
      }
      return output;
    }

    send({
      type: 'start',
      port: ports.port,
      games: [...scripts.games],
      ...(start.settings && { settings: start.settings }),
      ...(start.library && { library: start.library }),
    });

    return {
      connect: (id, { local }) => void send({ type: 'connect', id, local }),
      receive: (id, raw) => void send({ type: 'receive', id, raw }),
      disconnect: (id) => void send({ type: 'disconnect', id }),
      setAddresses: (addresses) => void send({ type: 'addresses', addresses: [...addresses] }),
      status: () => ({ playerCount: last.playerCount }),
      texts: () => last.texts,
      settings: () => last.settings,
      setLibrary: (library) => void send({ type: 'library', library }),
      useContent: (json) => send({ type: 'prompts', json }).prompts!,
      stop: () => clearTimeout(timer),
    };
  };
}
