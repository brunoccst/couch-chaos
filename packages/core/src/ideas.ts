/** Ready-made answers for players who would rather pick one than make one up. */
import { shuffle } from './guessing.ts';
import type { PlayerId } from './lobby.ts';
import { seeded } from './seeded.ts';

/** How many ideas a player is offered at most. */
export const IDEAS_SHOWN = 3;

/**
 * Deals ideas out like cards, so that no two players get the same one. Each bot gets one
 * first, to send as its answer; the people then share the rest evenly, up to IDEAS_SHOWN each.
 */
export function dealIdeas<Idea>(
  pool: readonly Idea[],
  people: readonly PlayerId[],
  bots: readonly PlayerId[],
  random: () => number,
): Record<PlayerId, Idea[]> {
  // A game has too few random numbers of its own to shuffle a long list with.
  const deck = shuffle(pool, seeded(random));
  const hands: Record<PlayerId, Idea[]> = {};
  for (const bot of bots) hands[bot] = deck.splice(0, 1);
  const each = Math.min(IDEAS_SHOWN, Math.floor(deck.length / Math.max(1, people.length)));
  for (const player of people) hands[player] = deck.splice(0, each);
  return hands;
}
