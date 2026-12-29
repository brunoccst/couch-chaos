/**
 * Who holds the remote: the one player whose phone may control the game. The first to join
 * has it, until they pass it on. While they are away for long, another stands in.
 */
import { people, type Player, type PlayerId } from './lobby.ts';

/** How long the holder can be disconnected before someone stands in. */
export const STAND_IN_MS = 30_000;

/** Plain data that survives JSON. */
export interface Remote {
  /** Whose it is. A stand-in only borrows it. */
  owner: PlayerId | null;
  /** When the owner was first seen disconnected. */
  awaySince: number | null;
}

export const NO_REMOTE: Remote = { owner: null, awaySince: null };

export interface HeldRemote {
  remote: Remote;
  /** Who may use it now. Null while nobody has joined. */
  holder: PlayerId | null;
  /** When the holder changes unless something else happens first. */
  wakeAt: number | null;
}

/** The players after the one at `at`, in joining order and round to those before. */
function after(players: readonly Player[], at: number): Player[] {
  return [...players.slice(at + 1), ...players.slice(0, at)];
}

/** `players` are in joining order. A bot never holds the remote. */
export function holdRemote(remote: Remote, all: readonly Player[], now: number): HeldRemote {
  const players = people(all);
  const at = Math.max(
    0,
    players.findIndex((player) => player.id === remote.owner),
  );
  const owner = players[at];
  if (!owner) return { remote: NO_REMOTE, holder: null, wakeAt: null };
  if (owner.connected) {
    return { remote: { owner: owner.id, awaySince: null }, holder: owner.id, wakeAt: null };
  }
  const awaySince = remote.owner === owner.id ? (remote.awaySince ?? now) : now;
  const next = { owner: owner.id, awaySince };
  if (now < awaySince + STAND_IN_MS) {
    return { remote: next, holder: owner.id, wakeAt: awaySince + STAND_IN_MS };
  }
  const standIn = after(players, at).find((player) => player.connected);
  return { remote: next, holder: standIn?.id ?? owner.id, wakeAt: null };
}

/** For good: whoever had it before does not get it back by itself. */
export function passRemote(to: PlayerId): Remote {
  return { owner: to, awaySince: null };
}

/** Call before a player is removed, so that the next one in joining order gets it. */
export function leaveRemote(remote: Remote, all: readonly Player[], leaving: PlayerId): Remote {
  if (remote.owner !== leaving) return remote;
  const players = people(all);
  const at = players.findIndex((player) => player.id === leaving);
  const rest = after(players, at);
  const next = rest.find((player) => player.connected) ?? rest[0];
  return next ? passRemote(next.id) : NO_REMOTE;
}
