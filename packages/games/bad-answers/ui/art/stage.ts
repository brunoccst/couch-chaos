/** Bad Answers Only is played on a painted theatre stage. */
import { brush, inked, INK, line, oval, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const shape = (id: string, d: string, fill: string, inside = ''): string =>
  inked(id, d, fill, inside, {
    width: 7,
    drop: [3, 4],
    shadow: { offset: [-18, -16], opacity: 0.22 },
  });

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** A curtain gathered by a cord. `side` is -1 for left and 1 for right. */
function curtain(side: -1 | 1): string {
  const x = (distance: number) => (side < 0 ? distance : 1280 - distance);
  const edge: Point[] = [
    [x(-30), -30],
    [x(190), -30],
    [x(170), 180],
    [x(105), 370],
    [x(72), 430],
    [x(120), 500],
    [x(175), 680],
    [x(-30), 690],
  ];
  const fold = (from: number, to: number) =>
    brush(
      [
        [x(from), 0],
        [x(to), 250],
        [x(30), 430],
        [x(to + 8), 560],
        [x(from), 680],
      ],
      14,
      '#6c1f2d',
    );
  return (
    shape(`curtain${side}`, smooth(edge, true, 9), '#a8384a', fold(60, 55) + fold(125, 100)) +
    brush(
      [
        [x(-10), 418],
        [x(40), 448],
        [x(86), 424],
      ],
      20,
      '#ffc857',
    ) +
    oval(x(84), 426, 13, 13, '#ffc857', 5)
  );
}

export function stageSvg(): string {
  const boards =
    `<rect width="1280" height="800" fill="#3b2b58"/>` +
    shape('back', box(150, 100, 980, 560), '#2f6f86', sunburst()) +
    // Two painted spotlights.
    `<path d="M250 0L330 0L520 660L160 660Z" fill="#fff6e5" opacity="0.13"/>` +
    `<path d="M950 0L1030 0L1120 660L760 660Z" fill="#fff6e5" opacity="0.13"/>`;

  const pelmet =
    shape('pelmet', `M130 -20H1150V70${repeat(10, () => 'q-51 62 -102 0')}Z`, '#8e2f3c') +
    repeat(21, (i) =>
      oval(212 + i * 43, 58 + (i % 2) * 3, 10, 10, i % 2 ? '#fff6e5' : '#ffc857', 4),
    );

  const floor =
    shape('boards', box(-30, 642, 1340, 190), '#b77b45') +
    line(
      'M0 690H1280M0 744H1280M180 642L120 800M420 642L390 800M860 642L890 800M1100 642L1160 800',
      '#8c5a30',
      5,
    );

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    boards +
    floor +
    pelmet +
    curtain(-1) +
    curtain(1) +
    `</svg>`
  );
}

/** Rays painted on the backdrop. */
function sunburst(): string {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2;
    return `${(640 + Math.cos(angle) * 900).toFixed(0)} ${(420 + Math.sin(angle) * 900).toFixed(0)}`;
  };
  return repeat(
    14,
    (i) => `<path d="M640 420L${point(i / 14)}L${point((i + 0.5) / 14)}Z" fill="#3a839b"/>`,
  );
}

/** The box the votes drop into. `id` must be unique on the page. */
export function ballotBoxSvg(id = 'ballot'): string {
  const small = (part: string, d: string, fill: string, inside = '') =>
    inked(`${id}-${part}`, d, fill, inside, { width: 6 });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" aria-hidden="true">` +
    small('paper', 'M54 22L142 34L130 102L42 88Z', '#fff6e5') +
    small('box', 'M24 82Q100 92 176 82L166 184Q100 194 34 184Z', '#2f8f8b') +
    small('lid', 'M14 70Q100 60 186 70L182 96Q100 90 18 96Z', '#ffc857') +
    line('M62 80Q100 76 138 80', INK, 8) +
    small('badge', smooth(ellipse(100, 140, 27, 27, 10)), '#d8452c') +
    line('M87 140l10 11l18 -21', '#fff6e5', 8) +
    `</svg>`
  );
}
