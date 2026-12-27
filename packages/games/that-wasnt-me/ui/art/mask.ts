/** A half mask with a moustache that has slipped. */
import { brush, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';

export function maskPart(x: number, y: number, size: number, colour: string): string {
  const s = size / 100;
  return (
    `<g transform="translate(${x} ${y}) scale(${s})">` +
    painted(
      'M-48 -14C-30 -38 -10 -18 0 -16C10 -18 30 -38 48 -14C50 16 26 30 8 10Q0 4 -8 10C-26 30 -50 16 -48 -14Z',
      colour,
    ) +
    painted(smooth(ellipse(-23, -5, 12, 8, 10)), '#21162b') +
    painted(smooth(ellipse(23, -5, 12, 8, 10)), '#21162b') +
    oval(-21, -7, 3, 3, '#fff') +
    oval(25, -7, 3, 3, '#fff') +
    `<g transform="rotate(-9 0 30)">` +
    brush(
      [
        [-34, 24],
        [-22, 38],
        [-6, 30],
        [0, 28],
        [6, 30],
        [22, 38],
        [36, 22],
      ],
      16,
    ) +
    `</g></g>`
  );
}
