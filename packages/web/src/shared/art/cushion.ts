/**
 * The cast: eight living couch cushions, one per seat. They differ in outline, pattern and
 * lightness, so nobody has to tell them apart by colour.
 */
import { cut, ellipse, type Point } from './paper.ts';

export type Mood = 'idle' | 'done' | 'cheer' | 'sad' | 'asleep';
export const MOODS: readonly Mood[] = ['idle', 'done', 'cheer', 'sad', 'asleep'];

const INK = '#2a1e33';
const PAPER = '#fff6e5';

interface Cushion {
  name: string;
  fill: string;
  mark: string;
  outline: Point[];
  pattern: string;
  /** Centre of the face. */
  face: Point;
  /** Extra pieces drawn behind the body. */
  behind?: string;
}

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

const grid = (step: number, make: (x: number, y: number, row: number) => string): string =>
  repeat(Math.ceil(200 / step), (row) =>
    repeat(Math.ceil(200 / step) + 1, (column) =>
      make(column * step + (row % 2 ? step / 2 : 0), row * step + step / 2, row),
    ),
  );

const stroke = (d: string, colour: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

const tassel = (x: number, y: number, colour: string): string =>
  `<path d="${cut(ellipse(x, y, 11, 11, 10), x + y, 3, 8)}" fill="${colour}"/>`;

const CAST: readonly Cushion[] = [
  {
    name: 'Pim',
    fill: '#f2b134',
    mark: '#fbe0a0',
    outline: [
      [28, 30],
      [100, 44],
      [172, 28],
      [158, 100],
      [174, 172],
      [100, 158],
      [26, 170],
      [42, 100],
    ],
    pattern: repeat(
      8,
      (i) => `<rect x="${14 + i * 24}" y="0" width="11" height="200" fill="#fbe0a0"/>`,
    ),
    face: [100, 102],
  },
  {
    name: 'Lulu',
    fill: '#c73f28',
    mark: '#f08a6e',
    outline: ellipse(100, 102, 78, 76),
    pattern: grid(30, (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#f08a6e"/>`),
    face: [100, 104],
  },
  {
    name: 'Bodo',
    fill: '#1f5f66',
    mark: '#4f9a97',
    outline: [
      [34, 60],
      [166, 60],
      [190, 80],
      [194, 106],
      [190, 134],
      [166, 152],
      [34, 152],
      [10, 134],
      [6, 106],
      [10, 80],
    ],
    pattern: grid(
      28,
      (x, y) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="#4f9a97"/>`,
    ),
    face: [100, 106],
  },
  {
    name: 'Nina',
    fill: '#a9deef',
    mark: '#4d9fc4',
    outline: [
      [100, 16],
      [118, 26],
      [188, 156],
      [176, 174],
      [24, 174],
      [12, 156],
      [82, 26],
    ],
    pattern: repeat(6, (row) =>
      stroke(
        `M0 ${40 + row * 28}${repeat(9, (i) => `L${i * 24 + 12} ${26 + row * 28}L${i * 24 + 24} ${40 + row * 28}`)}`,
        '#4d9fc4',
        7,
      ),
    ),
    face: [100, 124],
  },
  {
    name: 'Toto',
    fill: '#4b2858',
    mark: '#8d5c9c',
    outline: [
      [100, 54],
      [128, 28],
      [166, 28],
      [188, 58],
      [184, 100],
      [146, 144],
      [100, 182],
      [54, 144],
      [16, 100],
      [12, 58],
      [34, 28],
      [72, 28],
    ],
    pattern: grid(30, (x, y) =>
      stroke(`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`, '#8d5c9c', 5),
    ),
    face: [100, 92],
  },
  {
    name: 'Mimi',
    fill: '#7db046',
    mark: '#c5e08f',
    outline: [
      [56, 24],
      [144, 24],
      [190, 102],
      [144, 180],
      [56, 180],
      [10, 102],
    ],
    pattern: repeat(7, (row) =>
      stroke(`M0 ${30 + row * 26}${repeat(5, () => 'q12 -16 24 0t24 0')}`, '#c5e08f', 6),
    ),
    face: [100, 104],
  },
  {
    name: 'Kiki',
    fill: '#f6b3c6',
    mark: '#fff6e5',
    outline: [
      [52, 22],
      [148, 22],
      [142, 100],
      [150, 176],
      [50, 176],
      [58, 100],
    ],
    pattern:
      stroke('M100 100m-58 0a58 58 0 1 0 116 0a58 58 0 1 0 -116 0', '#d9678a', 7) +
      stroke('M100 100m-82 0a82 82 0 1 0 164 0a82 82 0 1 0 -164 0', '#d9678a', 7),
    face: [100, 100],
    behind: [
      [50, 24],
      [150, 24],
      [50, 176],
      [150, 176],
    ]
      .map(([x, y]) => tassel(x!, y!, '#d9678a'))
      .join(''),
  },
  {
    name: 'Zuzu',
    fill: '#2f4a8a',
    mark: '#fff6e5',
    outline: Array.from({ length: 48 }, (_, i): Point => {
      const angle = (i / 48) * Math.PI * 2;
      const size = 70 + 18 * Math.abs(Math.sin(angle * 4));
      return [100 + size * Math.cos(angle), 102 + size * Math.sin(angle)];
    }),
    pattern: grid(34, (x, y) => `<path d="M${x} ${y - 10}l9 10l-9 10l-9 -10Z" fill="#8fa6e0"/>`),
    face: [100, 104],
  },
];

export const SEATS = CAST.length;

export function cushionName(seat: number): string {
  return member(seat).name;
}

function member(seat: number): Cushion {
  const cushion = CAST[seat];
  if (!cushion) throw new Error(`No cushion for seat ${seat}`);
  return cushion;
}

function eyes(mood: Mood): string {
  if (mood === 'asleep') return stroke('M-24 -8q9 8 18 0M6 -8q9 8 18 0', INK, 4);
  if (mood === 'cheer') return stroke('M-24 -5q9 -14 18 0M6 -5q9 -14 18 0', INK, 5);
  const look = mood === 'done' ? -5 : mood === 'sad' ? 4 : 0;
  const eye = (x: number) =>
    `<circle cx="${x}" cy="-9" r="11" fill="#fff" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="${x}" cy="${-9 + look}" r="5" fill="${INK}"/>`;
  return (
    eye(-15) + eye(15) + (mood === 'sad' ? stroke('M-28 -24l14 -7M28 -24l-14 -7', INK, 4) : '')
  );
}

const MOUTHS: Record<Mood, string> = {
  idle: stroke('M-12 14q12 10 24 0', INK, 4.5),
  done: stroke('M-9 15h18', INK, 4.5),
  cheer: `<path d="M-17 9q17 32 34 0Z" fill="${INK}"/><path d="M-8 20q8 -7 16 0q-8 8 -16 0Z" fill="#f08a6e"/>`,
  sad: stroke('M-12 20q12 -11 24 0', INK, 4.5),
  asleep: `<circle cx="0" cy="17" r="5" fill="${INK}"/>`,
};

/**
 * One cushion as a standalone SVG. `id` must be unique on the page, because the pattern is
 * clipped by reference.
 */
export function cushionSvg(
  seat: number,
  mood: Mood = 'idle',
  id = `cushion-${seat}-${mood}`,
): string {
  const cushion = member(seat);
  const body = cut(cushion.outline, seat + 11, 2.2);
  const [x, y] = cushion.face;
  const snore =
    mood === 'asleep'
      ? stroke('M148 44h16l-16 18h16M174 18h12l-12 13h12', PAPER, 8) +
        stroke('M148 44h16l-16 18h16M174 18h12l-12 13h12', INK, 3.5)
      : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${cushion.name}">` +
    `<clipPath id="${id}"><path d="${body}"/></clipPath>` +
    `<path d="${body}" fill="${INK}" opacity="0.28" transform="translate(5 8)"/>` +
    (cushion.behind ?? '') +
    `<path d="${body}" fill="${cushion.fill}"/>` +
    `<g clip-path="url(#${id})">${cushion.pattern}</g>` +
    stroke(body, INK, 3) +
    `<g transform="translate(${x} ${y})">` +
    `<path d="${cut(ellipse(0, 3, 36, 34), seat + 31, 1.5, 14)}" fill="${PAPER}"/>` +
    eyes(mood) +
    MOUTHS[mood] +
    `</g>` +
    snore +
    `</svg>`
  );
}
