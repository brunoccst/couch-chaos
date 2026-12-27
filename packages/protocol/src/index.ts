import { isLanguage, type JoinRefusal, type Language, type PlayerId } from '@couch-chaos/core';

/** Longer messages are dropped before they are read. */
export const MAX_MESSAGE_LENGTH = 4096;

/** A phone or shared screen asks the host for something. The host decides. */
export type ClientMessage =
  /** A shared screen announces itself and asks for its view. */
  | { type: 'watch' }
  /** `id` is chosen by the sender, so that sending a command twice cannot count twice. */
  | { type: 'join'; id: string; name: string }
  | { type: 'claim'; id: string; name: string }
  | { type: 'rejoin'; id: string; token: string }
  | { type: 'set-language'; id: string; language: Language }
  | { type: 'select-address'; id: string; address: string };

export type ErrorCode = JoinRefusal['code'] | 'unknown-player' | 'not-allowed';

export interface PlayerView {
  phase: 'lobby';
  name: string;
  playerCount: number;
}

export interface ScreenView {
  phase: 'lobby';
  language: Language;
  players: { id: PlayerId; name: string; connected: boolean }[];
  /** Null while the host has no local network address. */
  joinUrl: string | null;
  /** Only filled for a screen that may control the game. */
  addresses: string[];
  selectedAddress: string | null;
  canControl: boolean;
}

export type HostMessage =
  | { type: 'seated'; playerId: PlayerId; token: string }
  | { type: 'player-view'; view: PlayerView }
  | { type: 'screen-view'; view: ScreenView }
  | { type: 'error'; id: string; code: ErrorCode; suggestion?: string }
  /** The same player or seat connected again elsewhere, so this connection ends. */
  | { type: 'replaced' };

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

  const { type, id, name, token, language, address } = data as Record<string, unknown>;
  if (type === 'watch') return { type };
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
    default:
      return null;
  }
}
