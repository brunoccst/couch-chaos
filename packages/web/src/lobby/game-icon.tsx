/** A game's picture in the lobby, or a cushion for one without its own. */
import type { GameUi } from '../game-ui.ts';
import { Cushion } from '../shared/art/art.tsx';

export function GameIcon({ game, seat }: { game: GameUi | null; seat: number }) {
  const svg = game?.icon?.();
  if (!svg) return <Cushion seat={seat} />;
  // As a picture, so that the names inside one game's drawing never meet another's.
  return (
    <img
      class="game-icon"
      alt=""
      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
    />
  );
}
