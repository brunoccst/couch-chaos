/**
 * The cast as full cartoon characters: the same eight cushions, one per seat, with rubber
 * limbs, gloves and slippers. They differ in outline, pattern and lightness, so nobody has to
 * tell them apart by colour.
 */
import { eyes, mouth, type Expression } from './face.ts';
import {
  brush,
  drop,
  hand,
  inked,
  INK,
  limb,
  line,
  oval,
  slipper,
  smooth,
  type HandShape,
} from './ink.ts';
import { ellipse, type Point } from './paper.ts';

export type { Expression };
export const EXPRESSIONS: readonly Expression[] = [
  'idle',
  'done',
  'cheer',
  'sad',
  'asleep',
  'shocked',
  'dizzy',
  'flat',
];

interface Character {
  name: string;
  /** Body, gloves and slippers. */
  body: string;
  gloves: string;
  slippers: string;
  outline: Point[];
  pattern: string;
  /** How far the face sits below the middle of the body. */
  face?: number;
  tassels?: string;
}

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** Seven rows of seven marks, every other row shifted by half a step. */
const scatter = (make: (x: number, y: number) => string): string =>
  repeat(49, (i) =>
    make((i % 7) * 34 - 4 + (Math.floor(i / 7) % 2) * 17, Math.floor(i / 7) * 30 + 8),
  );

const around = (count: number, radius: (i: number) => number, ry = 1): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    return [100 + Math.cos(angle) * radius(i), 102 + Math.sin(angle) * radius(i) * ry];
  });

const CAST: readonly Character[] = [
  {
    name: 'Pim',
    body: '#f07f2e',
    gloves: '#ffe2b0',
    slippers: '#1f7a78',
    tassels: '#1f7a78',
    outline: [
      [16, 18],
      [58, 36],
      [100, 40],
      [142, 35],
      [186, 16],
      [170, 60],
      [166, 100],
      [171, 140],
      [188, 184],
      [142, 166],
      [100, 162],
      [58, 167],
      [14, 184],
      [31, 140],
      [35, 100],
      [30, 60],
    ],
    pattern: repeat(
      9,
      (i) => `<rect x="${i * 25 - 2}" y="-40" width="11" height="280" fill="#ffe2b0"/>`,
    ),
  },
  {
    name: 'Lulu',
    body: '#d8452c',
    gloves: '#f58d6c',
    slippers: '#1f7a78',
    outline: ellipse(100, 102, 82, 78, 12),
    pattern: scatter((x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="#f58d6c"/>`),
  },
  {
    name: 'Bodo',
    body: '#1f7476',
    gloves: '#58aaa4',
    slippers: '#f5b52e',
    outline: [
      [20, 58],
      [60, 50],
      [140, 50],
      [180, 58],
      [200, 104],
      [182, 152],
      [140, 160],
      [60, 160],
      [18, 152],
      [0, 104],
    ],
    pattern: scatter(
      (x, y) => `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" fill="#58aaa4"/>`,
    ),
  },
  {
    name: 'Nina',
    body: '#a5dcf0',
    gloves: '#4d9fc4',
    slippers: '#d9678a',
    face: 16,
    outline: [
      [100, 4],
      [122, 26],
      [152, 86],
      [196, 160],
      [184, 180],
      [100, 176],
      [16, 180],
      [4, 160],
      [48, 86],
      [78, 26],
    ],
    pattern: repeat(7, (row) =>
      line(`M-10 ${40 + row * 27}${'l14 -14l14 14'.repeat(8)}`, '#4d9fc4', 6),
    ),
  },
  {
    name: 'Toto',
    body: '#6b3a7d',
    gloves: '#a673b8',
    slippers: '#7db046',
    face: -6,
    outline: [
      [100, 50],
      [126, 24],
      [166, 22],
      [194, 54],
      [188, 100],
      [150, 146],
      [100, 186],
      [50, 146],
      [12, 100],
      [6, 54],
      [34, 22],
      [74, 24],
    ],
    pattern: scatter((x, y) =>
      line(`M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`, '#a673b8', 5),
    ),
  },
  {
    name: 'Mimi',
    body: '#83b948',
    gloves: '#cbe695',
    slippers: '#6b3a7d',
    outline: [
      [52, 20],
      [100, 24],
      [148, 20],
      [172, 60],
      [194, 102],
      [172, 146],
      [148, 184],
      [100, 180],
      [52, 184],
      [28, 146],
      [6, 102],
      [28, 60],
    ],
    pattern: repeat(8, (row) =>
      line(`M-10 ${22 + row * 26}${'q12 -15 24 0t24 0'.repeat(5)}`, '#cbe695', 6),
    ),
  },
  {
    name: 'Kiki',
    body: '#f7afc5',
    gloves: '#d9678a',
    slippers: '#2f4a8a',
    outline: [
      [44, 8],
      [100, 24],
      [156, 8],
      [146, 60],
      [142, 100],
      [147, 142],
      [158, 192],
      [100, 178],
      [42, 192],
      [53, 142],
      [58, 100],
      [54, 60],
    ],
    pattern: repeat(14, (i) => line(`M${i * 26 - 120} -10l140 230`, '#d9678a', 6)),
  },
  {
    name: 'Zuzu',
    body: '#3557a5',
    gloves: '#9db4ea',
    slippers: '#f58d6c',
    outline: around(16, (i) => (i % 2 ? 68 : 92)),
    pattern: scatter((x, y) => `<path d="M${x} ${y - 10}l9 10l-9 10l-9 -10Z" fill="#9db4ea"/>`),
  },
];

export const CAST_SIZE = CAST.length;

/** The elbow, the hand, the hand's turn and its shape, from where the arm leaves the body. */
type Arm = [Point, Point, number, HandShape];

interface Pose {
  /** Squash and stretch, and how far the top leans. */
  wide: number;
  tall: number;
  lean: number;
  left: Arm;
  right: Arm;
  /** The left hand rests on the hip, wherever this body's side is. */
  onHip?: boolean;
  /** Arms that hang or rest across the body are drawn over it, so no shape can hide them. */
  inFront?: ('left' | 'right')[];
  /** The two feet, from where the legs leave the body. */
  feet: [Point, Point];
  /** Turn of the slippers. */
  toes?: [number, number];
  /** How far the body is off the floor. */
  up: number;
}

const POSES: Record<Expression, Pose> = {
  idle: {
    wide: 1,
    tall: 1,
    lean: 4,
    up: 0,
    left: [[-34, 34], [4, 62], 150, 'fist'],
    right: [[42, 2], [66, -46], -70, 'open'],
    onHip: true,
    inFront: ['left'],
    feet: [
      [-4, 60],
      [8, 60],
    ],
  },
  done: {
    wide: 1.02,
    tall: 0.97,
    lean: -6,
    up: 0,
    left: [[-40, 26], [2, 48], 20, 'fist'],
    right: [[44, 26], [70, -4], -85, 'point'],
    onHip: true,
    inFront: ['left'],
    feet: [
      [4, 60],
      [22, 58],
    ],
  },
  cheer: {
    wide: 0.94,
    tall: 1.1,
    lean: 3,
    up: 34,
    left: [[-46, -14], [-52, -84], -112, 'open'],
    right: [[46, -14], [52, -88], -68, 'open'],
    feet: [
      [-34, 46],
      [36, 36],
    ],
    toes: [24, -28],
  },
  sad: {
    wide: 1.13,
    tall: 0.82,
    lean: 0,
    up: 0,
    left: [[-22, 44], [-20, 92], 96, 'mitt'],
    right: [[22, 44], [20, 92], 84, 'mitt'],
    inFront: ['left', 'right'],
    feet: [
      [-10, 52],
      [10, 52],
    ],
  },
  asleep: {
    wide: 1.1,
    tall: 0.88,
    lean: 12,
    up: 0,
    left: [[-26, 40], [-30, 86], 100, 'mitt'],
    right: [[16, 46], [-34, 60], 180, 'mitt'],
    inFront: ['left', 'right'],
    feet: [
      [-26, 50],
      [34, 50],
    ],
    toes: [-18, 18],
  },
  shocked: {
    wide: 0.8,
    tall: 1.26,
    lean: 0,
    up: 12,
    left: [[-44, -16], [-74, -62], -140, 'open'],
    right: [[44, -16], [74, -62], -40, 'open'],
    feet: [
      [-2, 52],
      [2, 52],
    ],
  },
  dizzy: {
    wide: 1.06,
    tall: 0.92,
    lean: -14,
    up: 0,
    left: [[-40, 20], [-62, 52], 140, 'open'],
    right: [[40, -4], [70, -20], -10, 'open'],
    feet: [
      [14, 56],
      [-8, 56],
    ],
  },
  flat: {
    wide: 1.5,
    tall: 0.2,
    lean: 0,
    up: -48,
    left: [[-20, -4], [-40, -12], -160, 'open'],
    right: [[20, -4], [40, -12], -20, 'open'],
    feet: [
      [-60, 4],
      [60, 4],
    ],
  },
};

/** Room for every pose of every character, including a jump and the sleeper's letters. */
export const CAST_VIEW_BOX = '-112 -120 424 392';

/** The floor the feet stand on, and the bottom of an unsquashed body. */
const FLOOR = 254;
/** A tighter frame for small places. Jumps and stretches reach outside it. */
const CLOSE_VIEW_BOX = '-52 -46 304 312';
const BASE = 178;

/** Where the body's outline crosses this height. */
function crossings(outline: Point[], y: number): number[] {
  return outline.flatMap(([x1, y1], i) => {
    const [x2, y2] = outline[(i + 1) % outline.length]!;
    return y1 !== y2 && y >= Math.min(y1, y2) && y <= Math.max(y1, y2)
      ? [x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)]
      : [];
  });
}

const leftEdge = (outline: Point[], y: number): number => Math.min(...crossings(outline, y));
const rightEdge = (outline: Point[], y: number): number => Math.max(...crossings(outline, y));

function character(seat: number): Character {
  const found = CAST[seat];
  if (!found) throw new Error(`No cushion for seat ${seat}`);
  return found;
}

export function castName(seat: number): string {
  return character(seat).name;
}

/**
 * One character in one pose, as a standalone SVG. `id` must be unique on the page, because
 * parts of the drawing are clipped by reference. The groups are named for animation.
 */
export function castSvg(
  seat: number,
  expression: Expression = 'idle',
  id = `cast-${seat}-${expression}`,
  frame: 'full' | 'close' = 'full',
  /** A bot wears two antennas, which move with every pose. */
  bot = false,
): string {
  const who = character(seat);
  const pose = POSES[expression];
  const { wide, tall, up } = pose;

  const posed = ([x, y]: Point): Point => {
    const height = (BASE - y) / 160;
    return [
      100 + (x - 100) * wide + pose.lean * height * height * 1.6,
      BASE - up - (BASE - y) * tall,
    ];
  };
  const outline = who.outline.map(posed);
  const middle = posed([100, 100]);

  // Each arm starts where the body's side is at arm height, so it never crosses the face.
  const bottom = Math.max(...outline.map(([, y]) => y));
  const shoulder = Math.min(middle[1] + 14, bottom - 8);
  const leftSide = leftEdge(outline, shoulder) + 7;
  const rightSide = rightEdge(outline, shoulder) - 7;
  const arm = ([elbow, end, turn, shape]: Arm, x: number): string =>
    limb(
      [
        [x, shoulder],
        [x + elbow[0], shoulder + elbow[1]],
        [x + end[0], shoulder + end[1]],
      ],
      8,
      who.body,
    ) + hand(x + end[0], shoulder + end[1], turn, shape, who.gloves);

  /** The hand rests just on the body's side, with the elbow well clear of it. */
  const armOnHip = (): string => {
    const y = Math.min(shoulder + 44 * tall, bottom - 14);
    const edge = leftEdge(outline, y) - 3;
    const elbow: Point = [Math.min(edge, leftSide) - 26, shoulder + 16 * tall];
    return (
      limb([[leftSide, shoulder], elbow, [edge, y]], 8, who.body) +
      hand(edge, y, 40, 'fist', who.gloves)
    );
  };
  const inFront = (side: 'left' | 'right'): boolean => pose.inFront?.includes(side) ?? false;
  const left = `<g class="arm left">${pose.onHip ? armOnHip() : arm(pose.left, leftSide)}</g>`;
  const right = `<g class="arm right">${arm(pose.right, rightSide)}</g>`;

  const hip = BASE - up - 14 * tall;
  const leg = (i: 0 | 1): string => {
    const side = i === 0 ? -1 : 1;
    const x = i === 0 ? 72 : 128;
    const [fx, fy] = pose.feet[i];
    return (
      limb(
        [
          [x, hip],
          [x + fx * 0.35 + side * 7, hip + fy * 0.5],
          [x + fx, hip + fy],
        ],
        8,
        who.body,
      ) + slipper(`${id}s${i}`, x + fx + side * 4, hip + fy + 6, side, who.slippers, pose.toes?.[i])
    );
  };

  const tassels = who.tassels
    ? [0, 4, 8, 12]
        .map((corner) => {
          const [x, y] = outline[corner]!;
          const sx = x < 100 ? -1 : 1;
          const sy = y < middle[1] ? -1 : 1;
          const turn = (Math.atan2(sy * 0.8, sx) * 180) / Math.PI;
          return (
            `<g transform="translate(${x - sx * 3} ${y - sy * 3}) rotate(${turn})">` +
            inked(`${id}t${corner}`, 'M0 -5L22 -13L20 -5L27 0L20 5L22 13L0 5Z', who.tassels!, '', {
              width: 4.5,
              shadow: { offset: [0, 0], opacity: 0 },
            }) +
            '</g>'
          );
        })
        .join('')
    : '';

  const body = inked(
    `${id}b`,
    smooth(outline, true, 5.2),
    who.body,
    `<g transform="translate(${100 - 100 * wide} ${BASE - up - BASE * tall}) scale(${wide} ${tall})">${who.pattern}</g>` +
      `<g transform="rotate(30 ${leftSide + 26} ${middle[1] - 46 * tall})" opacity="0.5">` +
      oval(leftSide + 26, middle[1] - 46 * tall, 9, 20 * tall, '#fff') +
      '</g>',
  );

  const [faceX, faceY] =
    expression === 'flat' ? [100, middle[1] - 10] : posed([100, 102 + (who.face ?? 0)]);
  const face =
    `<g class="face" transform="translate(${faceX} ${faceY})${expression === 'flat' ? '' : ' scale(1.08)'}">` +
    mouth(`${id}m`, expression) +
    eyes(`${id}e`, expression, who.body) +
    '</g>';

  const shadow = oval(100, FLOOR, expression === 'cheer' ? 58 : 84, 10, 'rgba(20,8,30,0.32)');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${frame === 'close' ? CLOSE_VIEW_BOX : CAST_VIEW_BOX}" role="img" aria-label="${who.name}">` +
    shadow +
    `<g class="character">` +
    (bot ? antennas(posed) : '') +
    tassels +
    `<g class="legs">${leg(0)}${leg(1)}</g>` +
    (inFront('left') ? '' : left) +
    (inFront('right') ? '' : right) +
    `<g class="body">${body}</g>` +
    (inFront('left') ? left : '') +
    (inFront('right') ? right : '') +
    face +
    '</g>' +
    extras(expression) +
    '</svg>'
  );
}

/** Two stalks from behind the head, each with a yellow bulb. */
function antennas(posed: (point: Point) => Point): string {
  return (
    '<g class="antennas">' +
    [-1, 1]
      .map((side) => {
        const [x, y] = posed([100 + side * 20, 90]);
        const [tx, ty] = posed([100 + side * 42, -14]);
        const stalk = `M${x} ${y}L${tx} ${ty}`;
        return (
          line(stalk, INK, 15) +
          line(stalk, '#c9d3dc', 6) +
          `<circle cx="${tx}" cy="${ty - 6}" r="14" fill="#ffd23e" stroke="${INK}" stroke-width="6"/>`
        );
      })
      .join('') +
    '</g>'
  );
}

/** What flies around a character: tears, sweat, snores and lines of a jump. */
function extras(expression: Expression): string {
  const snore = 'M192 6h22l-22 24h22M226 -34h16l-16 18h16';
  const marks: Partial<Record<Expression, string>> = {
    sad: drop(62, 122, 8, 0.95),
    asleep: line(snore, INK, 12) + line(snore, '#fff6e5', 5),
    shocked: drop(-6, -46, -40) + drop(206, -46, 40) + drop(216, -4, 65, 0.8),
    cheer:
      brush(
        [
          [-20, 206],
          [-26, 222],
          [-24, 240],
        ],
        6,
      ) +
      brush(
        [
          [222, 206],
          [228, 222],
          [226, 240],
        ],
        6,
      ),
  };
  const drawn = marks[expression];
  return drawn ? `<g class="extras">${drawn}</g>` : '';
}
