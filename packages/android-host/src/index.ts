import { createHost, rankAddresses, type NetworkAddress } from '@couch-chaos/host-runtime';
import { MESSAGES } from '@couch-chaos/i18n';
import { MAX_MESSAGE_LENGTH, type HostMessage } from '@couch-chaos/protocol';

/** What the Android shell tells the game. */
export type ShellEvent =
  | { type: 'start'; port: number }
  | { type: 'connect'; id: string; local: boolean }
  | { type: 'receive'; id: string; raw: string }
  | { type: 'disconnect'; id: string }
  | { type: 'interfaces'; found: NetworkAddress[] }
  | { type: 'wake' };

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
  /** The longest WebSocket message the shell should accept, in bytes. */
  maxFrameSize: number;
  /** Texts for the close confirmation, in the game's language. */
  texts: { closeQuestion: string; closeWarning: string; close: string; keepOpen: string };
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

  const host = createHost({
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
  });

  function apply(event: ShellEvent): void {
    switch (event.type) {
      case 'start':
        port = event.port;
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
    apply(event);
    const { playerCount, language } = host.status();
    const { closeQuestion, closeWarning, close, keepOpen } = MESSAGES[language];
    const output: ShellOutput = {
      actions: actions.splice(0),
      playerCount,
      maxFrameSize: MAX_MESSAGE_LENGTH * 4,
      texts: { closeQuestion, closeWarning, close, keepOpen },
    };
    if (wakeAt !== undefined) output.wakeAt = wakeAt;
    return JSON.stringify(output);
  };
}
