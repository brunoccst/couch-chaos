/** Bad Answers Only is played on a painted theatre stage. */
import { brush, inked, INK, line, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** A velvet curtain gathered by a gold cord with a tassel. `side` is -1 for left and 1 for right. */
function curtain(side: -1 | 1): string {
  const x = (distance: number) => (side < 0 ? distance : 1280 - distance);
  const edge: Point[] = [
    [x(-30), -30],
    [x(200), -30],
    [x(178), 190],
    [x(105), 390],
    [x(68), 462],
    [x(112), 540],
    [x(164), 780],
    [x(-30), 800],
  ];
  const fold = (top: number, waist: number) =>
    brush(
      [
        [x(top), -10],
        [x(waist + 18), 210],
        [x(waist * 0.55 + 10), 450],
        [x(waist * 0.7 + 10), 590],
        [x(top * 0.75 + 10), 770],
      ],
      17,
      '#5f0c1a',
    );
  return (
    painted(smooth(edge, true, 9), '#8f1626') +
    fold(36, 26) +
    fold(90, 52) +
    fold(150, 82) +
    brush(
      [
        [x(-10), 438],
        [x(40), 480],
        [x(84), 450],
      ],
      24,
      '#ffc21f',
    ) +
    painted(
      `M${x(74)} 466L${x(62)} 530L${x(102)} 530L${x(92)} 466Z`,
      '#ffc21f',
      line(`M${x(76)} 478L${x(72)} 526M${x(87)} 478L${x(89)} 526`, INK, 3),
    ) +
    oval(x(82), 454, 16, 16, '#ffc21f', 5)
  );
}

/** A thrown tomato that stayed where it landed, with its juice. */
function splat(x: number, y: number, size: number, seed: number): string {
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
        x + Math.cos(angle + turn) * size * far,
        y + Math.sin(angle + turn) * size * far * 0.9,
      ]);
    }
  }
  return (
    painted(smooth(points, true, 5), '#e23b26') +
    oval(x + size * 1.5, y - size * 0.75, size * 0.14, size * 0.14, '#e23b26', 4) +
    oval(x - size * 1.4, y + size * 0.8, size * 0.17, size * 0.15, '#e23b26', 4) +
    oval(x - size * 0.3, y - size * 0.3, size * 0.2, size * 0.11, '#ff9d85', 0)
  );
}

export function stageSvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#a92a2b"/>` +
    sunburst() +
    splat(262, 238, 30, 1) +
    splat(1036, 500, 24, 2);

  const pelmet =
    painted(`M-20 -30H1300V58${repeat(12, () => 'q-55 72 -110 0')}Z`, '#b01f31') +
    repeat(12, (i) => line(`M${1245 - i * 110} -10V78`, '#7c1222', 6)) +
    repeat(36, (i) => oval(10 + i * 36, 18, 11, 11, i % 2 ? '#fff3c4' : '#ffc21f', 4));

  const floor =
    painted(box(-30, 646, 1340, 190), '#a85a2a') +
    line('M0 694H1280M0 748H1280', '#7a3c18', 5) +
    repeat(8, (i) => line(`M${i * 172 + 60} ${i % 2 ? 694 : 648}v48`, '#7a3c18', 5));

  const footlights = repeat(9, (i) => {
    const x = 130 + i * 127;
    return painted(
      `M${x - 34} 812Q${x - 34} 764 ${x} 764Q${x + 34} 764 ${x + 34} 812Z`,
      '#d99a18',
      oval(x, 778, 17, 7, '#fff3c4', 0),
    );
  });

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    floor +
    footlights +
    curtain(-1) +
    curtain(1) +
    pelmet +
    `</svg>`
  );
}

/** Rays painted on the backdrop. */
function sunburst(): string {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2;
    return `${(640 + Math.cos(angle) * 950).toFixed(0)} ${(380 + Math.sin(angle) * 950).toFixed(0)}`;
  };
  return repeat(
    12,
    (i) => `<path d="M640 380L${point(i / 12)}L${point((i + 0.5) / 12)}Z" fill="#b83532"/>`,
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
