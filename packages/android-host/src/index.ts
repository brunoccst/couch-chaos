import { createBadAnswers, parsePrompts, STARTER_PROMPTS } from '@couch-chaos/bad-answers';
import {
  createHost,
  rankAddresses,
  type HostPorts,
  type NetworkAddress,
} from '@couch-chaos/host-runtime';
import { MESSAGES } from '@couch-chaos/i18n';
import { MAX_MESSAGE_LENGTH, type HostMessage } from '@couch-chaos/protocol';

/** What the Android shell tells the game. */
export type ShellEvent =
  /** `snapshot` carries on the game of an engine that was lost. */
  | { type: 'start'; port: number; snapshot?: string }
  | { type: 'connect'; id: string; local: boolean }
  | { type: 'receive'; id: string; raw: string }
  | { type: 'disconnect'; id: string }
  | { type: 'interfaces'; found: NetworkAddress[] }
  | { type: 'wake' }
  /** A prompt file that the host picked. Null goes back to the built-in prompts. */
  | { type: 'prompts'; json: string | null };

export interface ShellInput {
  event: ShellEvent;
  /** Milliseconds from any fixed point. The engine has no clock that the shell can rely on. */
  now: number;
  /** Unguessable random strings. The engine has no source of randomness of its own. */
  secrets: string[];
}

/** What the shell must do, in this order. A missing `message` means: close the connection. */
export interface ShellAction {
  id: string;
  message?: string;
}

export interface ShellOutput {
  actions: ShellAction[];
  /**
   * Send a `wake` event once the clock reaches this time. Null means that none is needed.
   * Missing means that the last answer still holds.
   */
  wakeAt?: number | null;
  playerCount: number;
  /** The game after this event. The shell keeps it in memory, to restart a lost engine. */
  snapshot: string;
  /** The longest WebSocket message the shell should accept, in bytes. */
  maxFrameSize: number;
  /** How a `prompts` event went: the number of prompts now in use, or why the file failed. */
  prompts?: { count: number } | { error: string };
  /** Texts for the app's own dialogs, in the game's language. */
  texts: {
    closeQuestion: string;
    closeWarning: string;
    close: string;
    keepOpen: string;
    promptsImported: string;
    promptsRejected: string;
    builtInPrompts: string;
    ok: string;
  };
}

/**
 * The Android side of the shared host logic. The engine can only be called with a script that
 * returns a string, so every call takes JSON and returns JSON.
 */
export function createBridge(): (input: string) => string {
  let secrets: string[] = [];
  const actions: ShellAction[] = [];
  let port = 0;
  let now = 0;
  let wakeAt: number | null | undefined;

  // The game reads this list each time it draws a prompt, so it is changed in place.
  const prompts = [...STARTER_PROMPTS];
  let imported: ShellOutput['prompts'];

  function usePrompts(json: string | null): void {
    try {
      const next = json === null ? STARTER_PROMPTS : parsePrompts(json);
      prompts.splice(0, prompts.length, ...next);
      imported = { count: prompts.length };
    } catch (error) {
      imported = { error: (error as Error).message };
    }
  }

  const ports: HostPorts = {
    get port() {
      return port;
    },
    now: () => now,
    wakeAt(time) {
      wakeAt = time;
    },
    newSecret() {
      const secret = secrets.pop();
      if (secret === undefined) throw new Error('The shell sent too few secrets.');
      return secret;
    },
    send(id: string, message: HostMessage) {
      actions.push({ id, message: JSON.stringify(message) });
    },
    close(id: string) {
      actions.push({ id });
    },
  };
  const host = createHost(ports, { game: createBadAnswers(prompts) });

  function apply(event: ShellEvent): void {
    switch (event.type) {
      case 'start':
        port = event.port;
        if (event.snapshot !== undefined) host.restore(event.snapshot);
        return;
      case 'connect':
        host.connect(event.id, { local: event.local });
        return;
      case 'receive':
        host.receive(event.id, event.raw);
        return;
      case 'disconnect':
        host.disconnect(event.id);
        return;
      case 'wake':
        host.wake();
        return;
      case 'prompts':
        usePrompts(event.json);
        return;
      case 'interfaces':
        host.setAddresses(rankAddresses(event.found));
        return;
    }
  }

  return (input) => {
    const { event, secrets: fresh, now: time } = JSON.parse(input) as ShellInput;
    secrets = [...fresh];
    now = time;
    wakeAt = undefined;
    imported = undefined;
    apply(event);
    const { playerCount, language } = host.status();
    const text = MESSAGES[language];
    const output: ShellOutput = {
      actions: actions.splice(0),
      playerCount,
      snapshot: host.snapshot(),
      maxFrameSize: MAX_MESSAGE_LENGTH * 4,
      texts: {
        closeQuestion: text.closeQuestion,
        closeWarning: text.closeWarning,
        close: text.close,
        keepOpen: text.keepOpen,
        promptsImported: text.promptsImported,
        promptsRejected: text.promptsRejected,
        builtInPrompts: text.builtInPrompts,
        ok: text.ok,
      },
    };
    if (wakeAt !== undefined) output.wakeAt = wakeAt;
    if (imported) output.prompts = imported;
    return JSON.stringify(output);
  };
}
