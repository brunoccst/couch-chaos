/**
 * Runs the host script and the games' rules scripts, as the Android app does, and keeps their
 * timers. The scripts get a context of their own, with none of Node's objects in it.
 */
import { randomBytes } from 'node:crypto';
import { createContext, runInContext } from 'node:vm';
import type { ShellEvent, ShellGame, ShellOutput } from '@couch-chaos/android-host';
import type { ContentResult } from '@couch-chaos/core';
import type { HostFactory, ServedHost } from './server.ts';

/** The most a single event can use: new seats, the prompt draw and the shuffled answers. */
const SECRETS_PER_CALL = 64;

export interface Scripts {
  host: string;
  rules: readonly string[];
  games: readonly ShellGame[];
}

export interface ScriptHost extends ServedHost {
  /** Replaces the content that the host may edit. Null goes back to what came with the game. */
  useContent(json: string | null): ContentResult;
  /** The texts for the app's own dialogs, in the game's language. */
  texts(): ShellOutput['texts'];
}

export function scriptHost(scripts: Scripts): HostFactory<ScriptHost> {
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
      return output;
    }

    send({ type: 'start', port: ports.port, games: [...scripts.games] });

    return {
      connect: (id, { local }) => void send({ type: 'connect', id, local }),
      receive: (id, raw) => void send({ type: 'receive', id, raw }),
      disconnect: (id) => void send({ type: 'disconnect', id }),
      setAddresses: (addresses) => void send({ type: 'addresses', addresses: [...addresses] }),
      status: () => ({ playerCount: last.playerCount }),
      texts: () => last.texts,
      useContent: (json) => send({ type: 'prompts', json }).prompts!,
      stop: () => clearTimeout(timer),
    };
  };
}
