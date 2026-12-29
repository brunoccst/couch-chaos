import {
  isLanguage,
  type JoinRefusal,
  type Language,
  type Pause,
  type Phase,
  type PlayerId,
  type Standing,
} from '@couch-chaos/core';

/** Longer messages are dropped before they are read. */
export const MAX_MESSAGE_LENGTH = 4096;

/** A phone or shared screen asks the host for something. The host decides. */
export type ClientMessage =
  /** A shared screen announces itself and asks for its view. */
  /** `key` is kept by that screen, so that the host's permission survives a reload. */
  | { type: 'watch'; key?: string }
  /** `id` is chosen by the sender, so that sending a command twice cannot count twice. */
  | { type: 'join'; id: string; name: string }
  | { type: 'claim'; id: string; name: string }
  | { type: 'rejoin'; id: string; token: string }
  | { type: 'set-language'; id: string; language: Language }
  | { type: 'select-address'; id: string; address: string }
  | { type: 'set-rounds'; id: string; rounds: number }
  | { type: 'start' | 'pause' | 'resume' | 'play-again' | 'to-lobby'; id: string }
  /** `turn` is the stage the sender saw, so that one press skips one stage. */
  | { type: 'skip'; id: string; turn: number }
  | { type: 'remove-player'; id: string; playerId: PlayerId }
  /** Fills the next free seat with a bot. Only in the lobby. */
  | { type: 'add-bot'; id: string }
  /** Only the host device itself may give another screen the controls. */
  | { type: 'allow-screen'; id: string; code: string; allowed: boolean }
  /** Hands the remote to another player. */
  | { type: 'pass-remote'; id: string; playerId: PlayerId }
  /** Sound and animations of the host device's own screen. */
  | { type: 'set-screen'; id: string; settings: Partial<ScreenSettings> }
  /** Chooses the game to play, from those that are installed. Only in the lobby. */
  | { type: 'select-game'; id: string; game: string }
  /** Asks the app to look for, download or remove games. Only while nobody has joined. */
  | { type: 'library'; id: string; request: LibraryRequest }
  /** A player has read the introduction. */
  | { type: 'ready'; id: string }
  /** A command of the running game, which the game checks itself. */
  | { type: 'game'; id: string; command: unknown };

/** How the host device's own screen sounds and moves. */
export interface ScreenSettings {
  /** From 0 to 1. */
  music: number;
  effects: number;
  muted: boolean;
  calm: boolean;
}

/**
 * Messages only a shared screen that may control the game can send, and some of them the
 * phone of the player with the remote.
 */
export type ControlMessage = Exclude<
  ClientMessage,
  { type: 'watch' | 'join' | 'claim' | 'rejoin' | 'ready' | 'game' }
>;

export type LibraryRequest =
  | {
      do: 'check' | 'check-app' | 'update-app' | 'download-all' | 'cancel-download' | 'remove-all';
    }
  | { do: 'download' | 'remove'; game: string }
  | { do: 'set-auto'; on: boolean };

/** One run of downloading games: "Download all", or one game. */
export interface Download {
  /** The game being fetched, or null while newer versions of what is installed are. */
  game: string | null;
  /** Which game is being fetched, counted from 1. */
  done: number;
  total: number;
  /** In bytes, over everything the run fetches. `size` is 0 until that is known. */
  received: number;
  size: number;
  /** The games this run has fetched so far. */
  finished: string[];
}

/** What the app knows about updates and games that could be downloaded. */
export interface Library {
  /** Whether the app looks for updates by itself. */
  auto: boolean;
  state: 'idle' | 'checking' | 'downloading' | 'up-to-date' | 'failed' | 'cancelled';
  /**
   * How far the download of games has come, or null when none runs. Left out by an app that
   * is too old to report it or to know `cancel-download`.
   */
  download?: Download | null;
  /** True if the app knows `remove-all`. Left out by one that is too old. */
  removeAll?: boolean;
  /**
   * How the last look for a newer app alone went. Left out by an app that is too old to know
   * the `check-app` request, so that its screens ask it to `check` instead.
   */
  appCheck?: 'idle' | 'checking' | 'up-to-date' | 'failed';
  /**
   * How "Download all" is going, or how many games the last one could not fetch. Null if
   * there is nothing to say. Left out by an app that is too old to know `download-all`.
   */
  batch?: {
    /** The game being fetched, counted from 1. */
    done: number;
    total: number;
    failed: number;
  } | null;
  /** Games that are published but not installed. */
  available: {
    id: string;
    names: Record<string, string>;
    /** In bytes. */
    size: number;
    /** True if this game only works with a newer app. */
    needsNewApp: boolean;
  }[];
  /** A newer version of the installed app, if there is one. */
  app?: {
    version: string;
    /** In bytes. */
    size: number;
    /** False where the host has to fetch and replace the app by hand. */
    canInstall: boolean;
  };
}

export interface InstalledGame {
  id: string;
  names: Record<string, string>;
  /** False for a game that came with the app. */
  removable: boolean;
  /** Where the pages load this game's screens from. */
  path?: string;
  /** Whether bots can play it. */
  bots: boolean;
}

export interface Clock {
  remainingMs: number;
  totalMs: number;
}

/** What a shared screen and every phone are told about the moment the game is in. */
interface SessionView {
  phase: Phase;
  turn: number;
  /** Null in the lobby and on the final scoreboard. */
  clock: Clock | null;
  pause: Pause | null;
  /** The player who paused the game, if it was one. */
  pausedBy: string | null;
  intro: { step: number; stepId: string; totalSteps: number; ready: PlayerId[] } | null;
}

export type ErrorCode = JoinRefusal['code'] | 'no-game' | 'unknown-player' | 'not-allowed';

export interface PlayerView extends SessionView {
  playerId: PlayerId;
  name: string;
  seat: number;
  playerCount: number;
  score: number;
  /** Only on the final scoreboard. */
  rank: number | null;
  /** Where the pages load the game's screens from. */
  gamePath: string;
  /** Whatever the running game shows this player. Only the game's own screens read it. */
  game: unknown;
  /** Only for the player who holds the remote. */
  remote: RemoteView | null;
}

/** What the remote shows. It holds nothing about the running game. */
export interface RemoteView {
  /** True while skipping takes nothing from anyone. */
  canSkip: boolean;
  canStart: boolean;
  /** The language of the shared screen. */
  language: Language;
  players: ScreenPlayer[];
  games: InstalledGame[];
  selectedGame: string;
  rounds: number;
  roundChoices: readonly number[];
  /** Null until the host device's own screen has told the host. */
  screen: ScreenSettings | null;
}

export interface ScreenPlayer {
  id: PlayerId;
  name: string;
  seat: number;
  connected: boolean;
  bot?: true;
}

export interface ScreenView extends SessionView {
  language: Language;
  players: ScreenPlayer[];
  /** Who holds the remote. */
  remote: PlayerId | null;
  /**
   * Null except on the host device itself. `rev` changes when a phone changed `values`, and
   * `values` is null until this screen has sent its own.
   */
  screenSettings: { rev: number; values: ScreenSettings | null } | null;
  rounds: number;
  roundChoices: readonly number[];
  games: InstalledGame[];
  selectedGame: string;
  /** Null for a screen that may not control the game, or if the app cannot download. */
  library: Library | null;
  /** Best first. */
  standings: Standing[];
  canStart: boolean;
  /** Where the pages load the game's screens from. */
  gamePath: string;
  /** Whatever the running game shows everyone. */
  game: unknown;
  /** Null while the host has no local network address. */
  joinUrl: string | null;
  /** Only filled for a screen that may control the game. */
  addresses: string[];
  selectedAddress: string | null;
  canControl: boolean;
  /** How the host device names this screen. Null on the host device itself. */
  screenCode: string | null;
  /** The other shared screens. Only filled on the host device. */
  otherScreens: { code: string; allowed: boolean }[];
}

export type HostMessage =
  | { type: 'seated'; playerId: PlayerId; token: string }
  | { type: 'player-view'; view: PlayerView }
  | { type: 'screen-view'; view: ScreenView }
  | { type: 'error'; id: string; code: ErrorCode; suggestion?: string }
  /** The same player or seat connected again elsewhere, so this connection ends. */
  | { type: 'replaced' }
  /** The host removed this player. */
  | { type: 'removed' };

const MAX_ID_LENGTH = 64;

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

/** Returns null for anything that is not a well-formed message. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_MESSAGE_LENGTH) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;

  const {
    type,
    id,
    name,
    token,
    language,
    address,
    rounds,
    turn,
    playerId,
    command,
    key,
    code,
    allowed,
    game,
    request,
    settings,
  } = data as Record<string, unknown>;
  if (type === 'watch') return isText(key, MAX_ID_LENGTH) ? { type, key } : { type };
  if (!isText(id, MAX_ID_LENGTH)) return null;

  switch (type) {
    case 'join':
    case 'claim':
      return typeof name === 'string' ? { type, id, name } : null;
    case 'rejoin':
      return isText(token, MAX_ID_LENGTH) ? { type, id, token } : null;
    case 'set-language':
      return isLanguage(language) ? { type, id, language } : null;
    case 'select-address':
      return isText(address, MAX_ID_LENGTH) ? { type, id, address } : null;
    case 'set-rounds':
      return typeof rounds === 'number' ? { type, id, rounds } : null;
    case 'start':
    case 'pause':
    case 'resume':
    case 'play-again':
    case 'to-lobby':
    case 'ready':
    case 'add-bot':
      return { type, id };
    case 'allow-screen':
      return isText(code, MAX_ID_LENGTH) && typeof allowed === 'boolean'
        ? { type, id, code, allowed }
        : null;
    case 'set-screen': {
      const parsed = parseScreenSettings(settings);
      return parsed && { type, id, settings: parsed };
    }
    case 'select-game':
      return isText(game, MAX_ID_LENGTH) ? { type, id, game } : null;
    case 'library': {
      const parsed = parseLibraryRequest(request);
      return parsed && { type, id, request: parsed };
    }
    case 'skip':
      return typeof turn === 'number' ? { type, id, turn } : null;
    case 'remove-player':
    case 'pass-remote':
      return isText(playerId, MAX_ID_LENGTH) ? { type, id, playerId } : null;
    case 'game':
      return { type, id, command };
    default:
      return null;
  }
}

function parseScreenSettings(data: unknown): Partial<ScreenSettings> | null {
  if (typeof data !== 'object' || data === null) return null;
  const { music, effects, muted, calm } = data as Record<string, unknown>;
  const settings: Partial<ScreenSettings> = {};
  const isVolume = (value: unknown): value is number =>
    typeof value === 'number' && value >= 0 && value <= 1;
  if (isVolume(music)) settings.music = music;
  if (isVolume(effects)) settings.effects = effects;
  if (typeof muted === 'boolean') settings.muted = muted;
  if (typeof calm === 'boolean') settings.calm = calm;
  return Object.keys(settings).length > 0 ? settings : null;
}

function parseLibraryRequest(data: unknown): LibraryRequest | null {
  if (typeof data !== 'object' || data === null) return null;
  const { do: action, game, on } = data as Record<string, unknown>;
  if (
    action === 'check' ||
    action === 'check-app' ||
    action === 'update-app' ||
    action === 'download-all' ||
    action === 'cancel-download' ||
    action === 'remove-all'
  ) {
    return { do: action };
  }
  if (action === 'set-auto') return typeof on === 'boolean' ? { do: action, on } : null;
  if (action !== 'download' && action !== 'remove') return null;
  return isText(game, MAX_ID_LENGTH) ? { do: action, game } : null;
}
