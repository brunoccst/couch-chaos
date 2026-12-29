import { cleanName, freeVariation, sameName } from './names.ts';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;

export type PlayerId = string;

export interface Player {
  readonly id: PlayerId;
  readonly name: string;
  /** Secret that lets one phone take this seat again. Sent only to that phone. */
  readonly rejoinToken: string;
  readonly connected: boolean;
  /** Which couch cushion this player is, 0 to 7. Unique among current players. */
  readonly seat: number;
  /** A player that the host plays. Always connected, and no phone can take its seat. */
  readonly bot?: true;
}

/** Their names start with "Bot", so that every list shows what they are. */
export const BOT_NAMES = [
  'Bot Crumb',
  'Bot Button',
  'Bot Zipper',
  'Bot Fluff',
  'Bot Spring',
  'Bot Tassel',
  'Bot Patch',
  'Bot Thimble',
] as const;

/** The people among the players. */
export function people(players: readonly Player[]): Player[] {
  return players.filter((player) => !player.bot);
}

export type JoinRefusal =
  | { code: 'bad-name' }
  | { code: 'game-full' }
  /** A connected player has this name. */
  | { code: 'name-taken'; suggestion: string }
  /** A disconnected player has this name, so the newcomer may be that player. */
  | { code: 'name-away'; suggestion: string };

export type JoinResult =
  /** `dropped` is the bot that left to make room. */
  | { ok: true; players: Player[]; player: Player; dropped?: PlayerId }
  | ({ ok: false } & JoinRefusal);

export function join(
  players: readonly Player[],
  input: string,
  newSecret: () => string,
): JoinResult {
  const name = cleanName(input);
  if (name === null) return { ok: false, code: 'bad-name' };

  const holder = players.find((player) => sameName(player.name, name));
  if (holder) {
    const suggestion = freeVariation(
      name,
      players.map((player) => player.name),
    );
    return { ok: false, code: holder.connected ? 'name-taken' : 'name-away', suggestion };
  }
  // A person comes before a bot: the one added last leaves.
  const full = players.length >= MAX_PLAYERS;
  const dropped = full ? [...players].reverse().find((player) => player.bot) : undefined;
  if (full && !dropped) return { ok: false, code: 'game-full' };
  const staying = players.filter((player) => player !== dropped);

  const player: Player = {
    id: newSecret(),
    name,
    rejoinToken: newSecret(),
    connected: true,
    seat: freeSeat(staying),
  };
  const next = { ok: true as const, players: [...staying, player], player };
  return dropped ? { ...next, dropped: dropped.id } : next;
}

/** A bot in the next free seat, or null if every seat is taken. */
export function addBot(
  players: readonly Player[],
  newSecret: () => string,
): { players: Player[]; player: Player } | null {
  if (players.length >= MAX_PLAYERS) return null;
  const name = BOT_NAMES.find((bot) => !players.some((player) => sameName(player.name, bot)));
  if (name === undefined) return null;
  const player: Player = {
    id: newSecret(),
    name,
    // No message can carry an empty token, so no phone can take this seat.
    rejoinToken: '',
    connected: true,
    seat: freeSeat(players),
    bot: true,
  };
  return { players: [...players, player], player };
}

/**
 * "That's me": gives a disconnected player's seat to a phone that lost its token.
 * The old token stops working. Returns null if there is no such disconnected player.
 */
export function claim(
  players: readonly Player[],
  input: string,
  newSecret: () => string,
): { players: Player[]; player: Player } | null {
  const name = cleanName(input);
  if (name === null) return null;
  const holder = players.find((player) => !player.connected && sameName(player.name, name));
  if (!holder) return null;

  const player: Player = { ...holder, rejoinToken: newSecret(), connected: true };
  return { players: replace(players, player), player };
}

export function findByToken(players: readonly Player[], token: string): Player | undefined {
  return players.find((player) => player.rejoinToken === token);
}

export function setConnected(
  players: readonly Player[],
  id: PlayerId,
  connected: boolean,
): Player[] {
  return players.map((player) => (player.id === id ? { ...player, connected } : player));
}

function replace(players: readonly Player[], next: Player): Player[] {
  return players.map((player) => (player.id === next.id ? next : player));
}

function freeSeat(players: readonly Player[]): number {
  let seat = 0;
  while (players.some((player) => player.seat === seat)) seat += 1;
  return seat;
}
