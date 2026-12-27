/** Bad Answers Only is played on a game-show stage built from cardboard boxes. */
import { cut, ellipse, wobble, type Point } from '../../../shared/art/paper.ts';

const shape = (points: Point[], fill: string, seed: number, jitter = 3): string =>
  `<path d="${cut(points, seed, jitter, 50)}" fill="${fill}"/>`;

/** A curtain with a scalloped inner edge. `side` is -1 for left and 1 for right. */
function curtain(side: -1 | 1): string {
  const x = (distance: number) => (side < 0 ? distance : 1280 - distance);
  const fold = (width: number): Point[] => [
    [x(-20), -20],
    [x(width + 40), -20],
    [x(width + 15), 160],
    [x(width - 25), 330],
    [x(width - 55), 420],
    [x(width - 20), 520],
    [x(width + 5), 700],
    [x(-20), 700],
  ];
  return shape(fold(150), '#6c1f2d', 20 + side) + shape(fold(105), '#8e2f3c', 30 + side);
}

export function stageSvg(): string {
  const random = wobble(5);
  const bulbs = Array.from({ length: 23 }, (_, i) =>
    shape(
      ellipse(200 + i * 40, 76 + random() * 6, 11, 11, 10),
      i % 2 ? '#fff6e5' : '#f2b134',
      i,
      1,
    ),
  ).join('');
  const flutes = Array.from(
    { length: 27 },
    (_, i) =>
      `<rect x="${170 + i * 36}" y="120" width="4" height="520" fill="#8c6239" opacity="0.25"/>`,
  ).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="1280" height="800" fill="#2f2545"/>` +
    // Cardboard backdrop with packing tape.
    shape(
      [
        [150, 110],
        [1130, 100],
        [1140, 650],
        [140, 655],
      ],
      '#c89b6d',
      1,
      5,
    ) +
    flutes +
    shape(
      [
        [300, 98],
        [390, 108],
        [370, 150],
        [282, 138],
      ],
      '#e8d7ae',
      2,
    ) +
    shape(
      [
        [900, 100],
        [990, 96],
        [1006, 136],
        [918, 146],
      ],
      '#e8d7ae',
      3,
    ) +
    // Spotlights as sheets of thin paper.
    `<path d="M250 0L330 0L520 660L160 660Z" fill="#fff6e5" opacity="0.14"/>` +
    `<path d="M950 0L1030 0L1120 660L760 660Z" fill="#fff6e5" opacity="0.14"/>` +
    shape(
      [
        [160, 50],
        [1120, 45],
        [1124, 105],
        [156, 108],
      ],
      '#6c1f2d',
      4,
    ) +
    bulbs +
    curtain(-1) +
    curtain(1) +
    // Floor.
    shape(
      [
        [-20, 645],
        [1300, 640],
        [1300, 820],
        [-20, 820],
      ],
      '#8c6239',
      6,
    ) +
    shape(
      [
        [-20, 700],
        [1300, 694],
        [1300, 820],
        [-20, 820],
      ],
      '#6e4a2a',
      7,
    ) +
    `</svg>`
  );
}

/** The box the votes drop into. */
export function ballotBoxSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">` +
    shape(
      [
        [50, 20],
        [140, 34],
        [128, 100],
        [40, 86],
      ],
      '#fff6e5',
      41,
    ) +
    shape(
      [
        [22, 80],
        [178, 80],
        [168, 184],
        [32, 184],
      ],
      '#c89b6d',
      42,
    ) +
    shape(
      [
        [14, 70],
        [186, 70],
        [184, 96],
        [16, 96],
      ],
      '#8c6239',
      43,
    ) +
    shape(
      [
        [58, 78],
        [142, 78],
        [142, 86],
        [58, 86],
      ],
      '#2a1e33',
      44,
      1,
    ) +
    shape(ellipse(100, 140, 26, 26, 16), '#c73f28', 45) +
    `<path d="M88 140l9 10l17 -20" fill="none" stroke="#fff6e5" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}
