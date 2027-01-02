/** The furniture, the tower it makes, and what each player secretly wants of it. */

export const KINDS = ['piano', 'bathtub', 'sofa', 'fridge', 'lamp'] as const;
export type Kind = (typeof KINDS)[number];

export const WEIGHTS: Record<Kind, number> = { piano: 3, bathtub: 3, sofa: 2, fridge: 2, lamp: 1 };

export const SIDES = ['left', 'right'] as const;
export type Side = (typeof SIDES)[number];

export interface Piece {
  kind: Kind;
  side: Side;
}

export const FLOORS = 5;

export type Wish =
  | { type: 'side'; kind: Kind; side: Side; count: number }
  | { type: 'total'; kind: Kind; count: number }
  | { type: 'top'; kind: Kind }
  | { type: 'heavy'; side: Side }
  | { type: 'level' };

/** How much heavier the right is than the left. Negative while the left is heavier. */
export const lean = (floors: readonly (readonly Piece[])[]): number =>
  floors
    .flat()
    .reduce((sum, { kind, side }) => sum + (side === 'right' ? 1 : -1) * WEIGHTS[kind], 0);

/** The tower falls once one side is heavier than the other by more than this. */
export const limitFor = (players: number): number => Math.round(1.3 * players) + 4;

/** Every wish a game for this many players can hand out. */
export function allWishes(players: number): Wish[] {
  const onOneSide = Math.floor(players / 2) + 1;
  return [
    ...KINDS.flatMap((kind) =>
      SIDES.map((side): Wish => ({ type: 'side', kind, side, count: onOneSide })),
    ),
    ...KINDS.map((kind): Wish => ({ type: 'total', kind, count: players + 2 })),
    ...KINDS.map((kind): Wish => ({ type: 'top', kind })),
    ...SIDES.map((side): Wish => ({ type: 'heavy', side })),
    { type: 'level' },
  ];
}

export function met(wish: Wish, floors: readonly (readonly Piece[])[]): boolean {
  const pieces = floors.flat();
  switch (wish.type) {
    case 'side':
      return (
        pieces.filter((p) => p.kind === wish.kind && p.side === wish.side).length >= wish.count
      );
    case 'total':
      return pieces.filter((p) => p.kind === wish.kind).length >= wish.count;
    case 'top':
      return (floors[FLOORS - 1] ?? []).some((p) => p.kind === wish.kind);
    case 'heavy':
      return wish.side === 'right' ? lean(floors) > 0 : lean(floors) < 0;
    case 'level':
      return Math.abs(lean(floors)) <= 1;
  }
}
