import { MIN_PLAYERS } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { InstalledGame, ScreenPlayer } from '@couch-chaos/protocol';

/** Why Start is off. */
export function startHint(
  players: readonly ScreenPlayer[],
  game: InstalledGame | undefined,
  text: Messages,
): string {
  const bots = players.some((player) => player.bot);
  if (bots && game && !game.bots) return text.noBots;
  if (bots && !players.some((player) => !player.bot && player.connected)) return text.needPerson;
  return fill(text.needPlayers, { min: String(MIN_PLAYERS) });
}
