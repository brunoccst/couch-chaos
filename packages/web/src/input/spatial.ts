/** Which control an arrow or direction pad moves to. */
export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The index of the closest box in that direction, or null if there is none.
 * Distance is measured between edges, so a wide control is near everything beside it.
 */
export function nearest(from: Box, boxes: readonly Box[], direction: Direction): number | null {
  const vertical = direction === 'up' || direction === 'down';
  const sign = direction === 'down' || direction === 'right' ? 1 : -1;
  const centre = (box: Box, along: boolean) =>
    along === vertical ? box.top + box.height / 2 : box.left + box.width / 2;
  const half = (box: Box, along: boolean) => (along === vertical ? box.height : box.width) / 2;

  let best: number | null = null;
  let bestScore = Infinity;
  boxes.forEach((box, i) => {
    const forward = (centre(box, true) - centre(from, true)) * sign;
    // Something in the same row is not "below" just for sitting a pixel lower.
    if (forward <= half(from, true)) return;
    const gap = Math.max(0, forward - half(box, true) - half(from, true));
    const aside = Math.abs(centre(box, false) - centre(from, false));
    const sideGap = Math.max(0, aside - half(box, false) - half(from, false));
    // The small last term breaks ties between controls at the same distance.
    const score = gap + sideGap + aside * 0.01;
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}
