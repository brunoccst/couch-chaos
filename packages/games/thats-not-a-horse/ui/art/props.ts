/** Things from the painter's studio, shared by its scenery and its icon. */
import { line, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

export const INK = '#21162b';

export const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

export const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

export const blob = (x: number, y: number, rx: number, ry: number, count = 12): string =>
  smooth(ellipse(x, y, rx, ry, count));

/** A splash of paint with a couple of drops beside it. */
export function splat(x: number, y: number, r: number, colour: string, seed = 1): string {
  const points: Point[] = [];
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2 + seed;
    const reach = 1 + 0.22 * Math.sin(i * 2.7 * seed);
    for (const [turn, far] of [
      [-0.17, reach * 0.97],
      [0, reach * 1.1],
      [0.17, reach * 0.97],
      [0.45, 0.6],
    ] as const) {
      points.push([
        x + Math.cos(angle + turn) * r * far,
        y + Math.sin(angle + turn) * r * far * 0.9,
      ]);
    }
  }
  return (
    painted(smooth(points, true, 5), colour, '', 6) +
    oval(x + r * 1.5, y - r * 0.75, r * 0.14, r * 0.14, colour, 4) +
    oval(x - r * 1.4, y + r * 0.8, r * 0.17, r * 0.15, colour, 4) +
    oval(x - r * 0.3, y - r * 0.3, r * 0.2, r * 0.11, '#ffffffbb')
  );
}

/** A horse that is not one: pink mane, a beak and spots. */
export const wrongHorse = (): string =>
  line('M-52 34L-58 82M-24 44L-22 84M22 44L18 84M48 34L56 80', INK, 22) +
  line('M-52 34L-58 82M-24 44L-22 84M22 44L18 84M48 34L56 80', '#a8683a', 12) +
  painted(
    'M-70 6C-76 -26 -30 -34 10 -30C24 -34 28 -78 40 -92C62 -104 94 -92 104 -76C112 -62 96 -54 78 -56C70 -30 80 10 62 34C40 56 -62 56 -70 6Z',
    '#c98046',
    repeat(3, (i) => oval(-42 + i * 30, 8 + (i % 2) * 12, 11, 9, '#8c4f26')),
    7,
  ) +
  painted(
    'M36 -92C18 -96 12 -80 20 -72C6 -72 4 -56 14 -50C2 -46 2 -34 12 -30L26 -34C32 -50 34 -76 44 -90Z',
    '#f7afc5',
    '',
    5,
  ) +
  painted('M96 -78L142 -70L97 -57Z', '#ffb300', line('M100 -67L134 -69', INK, 3), 5) +
  oval(68, -78, 13, 14, '#fff', 4.5) +
  oval(72, -76, 5, 6, INK) +
  painted('M44 -94L40 -116L60 -100Z', '#c98046', '', 5) +
  line('M-68 -4C-100 -10 -86 -44 -104 -40C-116 -36 -108 -22 -100 -26', INK, 13) +
  line('M-68 -4C-100 -10 -86 -44 -104 -40C-116 -36 -108 -22 -100 -26', '#f7afc5', 6);

export const place = (x: number, y: number, scale: number, content: string, turn = 0): string =>
  `<g transform="translate(${x} ${y}) scale(${scale}) rotate(${turn})">${content}</g>`;
