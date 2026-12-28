/** A game's picture in the lobby, or a cushion for one without its own. */
import { Cushion } from '../shared/art/art.tsx';

export function GameIcon({ svg, seat }: { svg: string | undefined; seat: number }) {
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
