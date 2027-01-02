/**
 * What a game is like, said in one place per game: its about.ts. The comparison table in
 * docs/games and the filter in "Choose a game" are both made from it. See docs/game-looks.md.
 */

/** What players do in a game, in the order the filter offers it. */
export const FILTERS = [
  'drawing',
  'writing',
  'talking',
  'bluffing',
  'memory',
  'friends',
  'no-typing',
  'teamwork',
  'quick-fingers',
] as const;

export type Filter = (typeof FILTERS)[number];

export interface About {
  /** What the game is there to do to the room. */
  intent: string;
  /** What a player tries to do. */
  goal: string;
  rules: string;
  mechanic: string;
  points: string;
  /** Who plays against whom. */
  sides: string;
  /** The longest it takes five players at the standard length, without the introduction. */
  minutes: number;
  filters: readonly Filter[];
}
