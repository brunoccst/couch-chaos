import type { ContentResult, GameDefinition, LoadedGame } from '@couch-chaos/core';
import {
  createHost,
  rankAddresses,
  type Host,
  type HostPorts,
  type LobbySettings,
  type NetworkAddress,
} from '@couch-chaos/host-runtime';
import { MESSAGES } from '@couch-chaos/i18n';
import {
  MAX_MESSAGE_LENGTH,
  type HostMessage,
  type Library,
  type LibraryRequest,
} from '@couch-chaos/protocol';

/** A game package that the shell has loaded the rules script of. */
export interface ShellGame {
  id: string;
  /** Where the shell serves the package's files. */
  path: string;
  /** The text of the package's content file. */
  content: string;
  names?: Record<string, string>;
  removable?: boolean;
}

/** What an app tells the game. */
export type { Library, LibraryRequest, LobbySettings };

export type ShellEvent =
  /** `snapshot` carries on the game of an engine that was lost. */
  | {
      type: 'start';
      port: number;
      games: ShellGame[];
      /** What was chosen in the lobby before the host was reloaded. */
      settings?: LobbySettings;
      /** The app can download games. */
      library?: Library;
      snapshot?: string;
    }
  | { type: 'library'; library: Library }
  | { type: 'connect'; id: string; local: boolean }
  | { type: 'receive'; id: string; raw: string }
  | { type: 'disconnect'; id: string }
  | { type: 'interfaces'; found: NetworkAddress[] }
  /** Addresses that the shell has put in order itself. */
  | { type: 'addresses'; addresses: string[] }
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
  /** For the next start, if the host is reloaded. */
  settings: LobbySettings;
  /** What screens asked the app to do about updates and games. */
  requests: LibraryRequest[];
  /** The game after this event. The shell keeps it in memory, to restart a lost engine. */
  snapshot: string;
  /** The longest WebSocket message the shell should accept, in bytes. */
  maxFrameSize: number;
  /** How a `prompts` event went: the number of prompts now in use, or why the file failed. */
  prompts?: ContentResult;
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
 * The side of the shared host logic that the apps load as a script. A JavaScript engine can
 * only be called with a script that returns a string, so every call takes JSON and returns JSON.
 * `definitions` are the games whose rules scripts have been loaded.
 */
export function createBridge(
  definitions: () => readonly GameDefinition[],
): (input: string) => string {
  let secrets: string[] = [];
  const actions: ShellAction[] = [];
  let port = 0;
  let now = 0;
  let wakeAt: number | null | undefined;

  let started: { host: Host; games: LoadedGame[] } | null = null;
  const requests: LibraryRequest[] = [];
  let imported: ContentResult | undefined;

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
    library(request) {
      requests.push(request);
    },
  };
  function start(event: Extract<ShellEvent, { type: 'start' }>): void {
    port = event.port;
    const loaded = event.games.flatMap(({ id, content, ...listed }) => {
      const definition = definitions().find((candidate) => candidate.id === id);
      return definition ? [{ ...listed, game: definition.create(content) }] : [];
    });
    if (event.games.length && !loaded.length) throw new Error('No game could be loaded.');
    const host = createHost(ports, {
      games: loaded.map(({ game, ...listed }) => ({ ...listed, module: game.module })),
      ...(event.settings && { settings: event.settings }),
    });
    started = { host, games: loaded.map(({ game }) => game) };
    if (event.snapshot !== undefined) host.restore(event.snapshot);
    if (event.library) host.setLibrary(event.library);
  }

  function apply(event: ShellEvent): void {
    if (event.type === 'start') {
      start(event);
      return;
    }
    if (!started) throw new Error('The host has not been started.');
    const { host, games } = started;
    switch (event.type) {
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
        // Only the game that takes prompts so far.
        imported = games.find((game) => game.module.id === 'bad-answers')?.useContent(event.json);
        return;
      case 'library':
        host.setLibrary(event.library);
        return;
      case 'interfaces':
        host.setAddresses(rankAddresses(event.found));
        return;
      case 'addresses':
        host.setAddresses(event.addresses);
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
    const { host } = started!;
    const { playerCount, language } = host.status();
    const text = MESSAGES[language];
    const output: ShellOutput = {
      actions: actions.splice(0),
      playerCount,
      settings: host.settings(),
      requests: requests.splice(0),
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
