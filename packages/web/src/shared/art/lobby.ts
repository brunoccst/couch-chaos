/** The lobby backdrop: a painted living room in the evening, with the big couch. */
import { brush, inked, INK, line, oval, smooth } from './ink.ts';
import { ellipse, type Point } from './paper.ts';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

/** A soft lumpy shape through the points. */
const soft = (points: Point[]): string => smooth(points, true, 7);

const shape = (name: string, d: string, fill: string, inside = ''): string =>
  inked(`room-${name}`, d, fill, inside, {
    width: 7,
    drop: [3, 4],
    shadow: { offset: [-18, -16], opacity: 0.22 },
  });

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

export function lobbySvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#3b2b58"/>` +
    // Wallpaper stripes, painted by hand.
    repeat(
      14,
      (i) => `<path d="M${i * 100 + 20} 0q14 320 -4 650h46q16 -330 2 -650Z" fill="#46356a"/>`,
    ) +
    oval(150, 250, 260, 250, 'rgba(255,200,87,0.13)');

  const window =
    shape('frame', box(924, 76, 252, 236), '#e9c58c') +
    shape(
      'night',
      box(946, 98, 208, 192),
      '#1d1733',
      oval(1094, 158, 34, 34, '#ffe9ad') +
        oval(1080, 148, 30, 30, '#1d1733') +
        [
          [985, 135],
          [1020, 215],
          [1128, 240],
          [975, 252],
        ]
          .map(([x, y]) => oval(x!, y!, 4, 4, '#fff6e5'))
          .join(''),
    ) +
    line('M1050 98V290M946 196H1154', '#e9c58c', 9) +
    brush(
      [
        [912, 318],
        [1050, 330],
        [1188, 316],
      ],
      18,
    );

  const lamp =
    line('M134 270C128 400 144 520 132 650', INK, 18) +
    line('M134 270C128 400 144 520 132 650', '#b98a55', 8) +
    shape(
      'foot',
      soft([
        [92, 656],
        [134, 640],
        [178, 656],
        [134, 668],
      ]),
      '#b98a55',
    ) +
    shape('shade', 'M92 170Q134 156 176 170L214 272Q134 296 52 270Z', '#ffc857');

  const floor =
    shape('floor', box(-30, 640, 1340, 190), '#9a6a40') +
    line('M0 700H1280M0 762H1280', '#7d5231', 5) +
    shape(
      'rug',
      soft(ellipse(640, 726, 480, 60, 16)),
      '#1f7a78',
      `<ellipse cx="640" cy="726" rx="400" ry="42" fill="none" stroke="#ffc857" stroke-width="10"/>`,
    );

  const couch =
    shape(
      'back',
      soft([
        [262, 392],
        [450, 366],
        [640, 392],
        [830, 366],
        [1018, 392],
        [1026, 480],
        [1016, 590],
        [640, 600],
        [264, 590],
        [254, 480],
      ]),
      '#a8384a',
    ) +
    brush(
      [
        [640, 400],
        [634, 470],
        [642, 540],
      ],
      9,
    ) +
    shape(
      'seat',
      soft([
        [232, 542],
        [440, 528],
        [640, 546],
        [840, 528],
        [1048, 542],
        [1054, 612],
        [1040, 660],
        [640, 668],
        [240, 660],
        [226, 612],
      ]),
      '#c04a5c',
    ) +
    [190, 1002]
      .map((x, i) =>
        shape(
          `arm${i}`,
          soft([
            [x - 14, 478],
            [x + 44, 450],
            [x + 102, 478],
            [x + 88, 560],
            [x + 94, 674],
            [x + 44, 682],
            [x - 6, 674],
            [x, 560],
          ]),
          '#8e2f3c',
        ),
      )
      .join('') +
    [262, 990].map((x, i) => shape(`leg${i}`, `M${x} 672h34l-8 40h-18Z`, '#3a2a20')).join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    window +
    floor +
    lamp +
    couch +
    `</svg>`
  );
}
