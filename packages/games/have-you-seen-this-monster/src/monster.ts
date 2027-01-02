/**
 * What a monster is made of. The monsters of the line-up and the parts that players draw are
 * both drawings of the same kind, and `sew` puts either into one creature.
 */
import { decodeDrawing, encodePoint, SIZE, THICK, THIN, type Line } from '@couch-chaos/core';

/** In the order in which they are handed out: a small group draws only the first four. */
export const PARTS = ['head', 'belly', 'legs', 'tail', 'arms', 'horns', 'wings'] as const;
export type Part = (typeof PARTS)[number];

/** How many kinds there are of each part. */
export const VARIANTS = 6;
/** Which kind each part of a monster is, for the parts it has. */
export type Monster = Partial<Record<Part, number>>;
/** A drawing of each part, as players draw them. */
export type Drawings = Partial<Record<Part, string>>;

/** A stroke on a 100 by 100 pad, as x and y in turn. */
type Stroke = number[];

const arc = (x: number, y: number, rx: number, ry: number, from = 0, to = 1): Stroke => {
  const steps = Math.max(6, Math.ceil((to - from) * 24));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = (from + ((to - from) * i) / steps) * 2 * Math.PI;
    return [x + rx * Math.cos(angle), y + ry * Math.sin(angle)];
  }).flat();
};
const circle = (x: number, y: number, r: number, ry = r): Stroke => arc(x, y, r, ry);
const dot = (x: number, y: number): Stroke => circle(x, y, 2.5);
const box = (x: number, y: number, w: number, h: number): Stroke => [
  ...[x, y, x + w, y, x + w, y + h, x, y + h, x, y],
];
const spiral = (x: number, y: number, r: number, turns: number): Stroke =>
  Array.from({ length: turns * 16 + 1 }, (_, i) => {
    const angle = (i / 16) * 2 * Math.PI;
    const radius = (r * i) / (turns * 16);
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  }).flat();

/** Each kind of each part. Kinds differ in shape and number, which a finger can draw. */
const SHAPES: Record<Part, Stroke[][]> = {
  head: [
    // Round, with one big eye.
    [circle(50, 50, 38), circle(50, 40, 13), dot(50, 40), arc(50, 60, 18, 12, 0.05, 0.45)],
    // Square, two eyes and a zigzag of teeth.
    [
      box(14, 16, 72, 68),
      circle(34, 38, 8),
      circle(66, 38, 8),
      [24, 64, 32, 74, 40, 64, 48, 74, 56, 64, 64, 74, 72, 64, 78, 72],
    ],
    // A triangle with three eyes.
    [[50, 8, 92, 88, 8, 88, 50, 8], dot(50, 38), dot(38, 56), dot(62, 56), [32, 72, 68, 72]],
    // Tall, with eyes on stalks and a round mouth.
    [
      circle(50, 62, 26, 34),
      [40, 32, 30, 10],
      [60, 32, 70, 10],
      circle(28, 8, 7),
      circle(72, 8, 7),
      circle(50, 70, 10, 12),
    ],
    // Wide and flat, three eyes in a row and the tongue out.
    [
      circle(50, 52, 46, 26),
      circle(28, 44, 6),
      circle(50, 40, 6),
      circle(72, 44, 6),
      [28, 62, 72, 62],
      [52, 62, 52, 80, 58, 86, 66, 80, 66, 62],
    ],
    // Furry all round, one eye and two fangs.
    [
      Array.from({ length: 33 }, (_, i) => {
        const angle = (i / 32) * 2 * Math.PI;
        const radius = i % 2 ? 46 : 32;
        return [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];
      }).flat(),
      circle(50, 42, 9),
      dot(50, 42),
      [36, 60, 64, 60],
      [40, 60, 43, 70, 46, 60],
      [54, 60, 57, 70, 60, 60],
    ],
  ],
  belly: [
    // Round with spots.
    [circle(50, 50, 40), circle(36, 36, 7), circle(62, 44, 9), circle(44, 66, 8)],
    // Square with stripes.
    [box(16, 14, 68, 72), [16, 32, 84, 32], [16, 50, 84, 50], [16, 68, 84, 68]],
    // A pear with three buttons.
    [
      [50, 8, 68, 16, 68, 36, 86, 66, 76, 90, 24, 90, 14, 66, 32, 36, 32, 16, 50, 8],
      dot(50, 32),
      dot(50, 52),
      dot(50, 72),
    ],
    // Round with a swirl.
    [circle(50, 50, 40), spiral(50, 50, 28, 3)],
    // An egg lying down, with a crossed-out navel.
    [circle(50, 50, 46, 30), [40, 40, 60, 60], [60, 40, 40, 60]],
    // Square with a zigzag.
    [box(18, 18, 64, 64), [18, 56, 30, 40, 42, 58, 54, 40, 66, 58, 82, 40]],
  ],
  legs: [
    // Two sticks with shoes.
    [[34, 10, 34, 76], [66, 10, 66, 76], circle(26, 82, 14, 8), circle(74, 82, 14, 8)],
    // Three stumps.
    [box(8, 20, 22, 60), box(39, 20, 22, 60), box(70, 20, 22, 60)],
    // Four thin legs.
    [
      [20, 14, 10, 86],
      [40, 14, 36, 86],
      [60, 14, 64, 86],
      [80, 14, 90, 86],
    ],
    // One leg with one huge foot.
    [[44, 8, 44, 66], [56, 8, 56, 66], circle(60, 78, 36, 14)],
    // Two bent like lightning.
    [
      [34, 8, 16, 34, 38, 56, 18, 86, 6, 86],
      [66, 8, 84, 34, 62, 56, 82, 86, 94, 86],
    ],
    // Three wavy tentacles.
    [22, 50, 78].map((x) => [x, 8, x - 12, 30, x + 10, 52, x - 10, 74, x + 4, 92]),
  ],
  tail: [
    // A pig's curl.
    [[4, 70, 28, 66, 44, 56], spiral(62, 46, 22, 3)],
    // A zigzag with an arrow at the end.
    [
      [4, 74, 28, 46, 44, 66, 66, 32, 78, 44],
      [68, 22, 94, 16, 88, 44, 68, 22],
    ],
    // A bush.
    [[4, 72, 40, 58], circle(56, 52, 16), circle(74, 40, 16), circle(76, 66, 16)],
    // Forked.
    [
      [4, 52, 56, 52],
      [56, 52, 94, 22],
      [56, 52, 94, 82],
    ],
    // A ball with spikes.
    [
      [4, 80, 30, 72, 50, 56],
      circle(66, 44, 18),
      [66, 26, 66, 10],
      [84, 44, 96, 44],
      [79, 31, 90, 20],
      [53, 31, 42, 20],
      [79, 57, 90, 68],
    ],
    // A fish's fin.
    [
      [4, 50, 54, 40],
      [4, 62, 54, 60],
      [54, 40, 92, 14, 78, 50, 92, 86, 54, 60],
    ],
  ],
  arms: [
    // A stick with three claws.
    [
      [6, 50, 70, 50],
      [70, 50, 94, 30],
      [70, 50, 96, 50],
      [70, 50, 94, 70],
    ],
    // A curling tentacle.
    [
      [6, 46, 30, 30, 52, 52, 72, 44, 84, 28, 74, 18, 66, 28],
      [6, 64, 30, 48, 52, 70, 82, 60, 94, 30, 78, 8, 60, 18, 66, 28],
    ],
    // A big round fist.
    [[6, 44, 52, 44], [6, 58, 52, 58], circle(72, 50, 22)],
    // A crab's pincer.
    [
      [6, 50, 44, 50],
      [44, 50, 60, 22, 94, 20, 72, 44, 44, 50, 72, 58, 94, 80, 60, 78, 44, 50],
    ],
    // A hand with five fingers.
    [
      [6, 56, 56, 50],
      circle(66, 48, 12),
      [62, 37, 58, 14],
      [70, 37, 74, 12],
      [76, 42, 92, 24],
      [78, 50, 96, 48],
      [74, 58, 90, 72],
    ],
    // A stump with a hook.
    [box(6, 38, 34, 26), [40, 51, 66, 51, 82, 40, 82, 22, 66, 18, 60, 32]],
  ],
  horns: [
    // One straight horn.
    [
      [38, 84, 50, 8, 62, 84, 38, 84],
      [42, 58, 58, 58],
      [46, 34, 54, 34],
    ],
    // Two curved ones.
    [
      [22, 84, 8, 50, 22, 14, 26, 50, 42, 84],
      [78, 84, 92, 50, 78, 14, 74, 50, 58, 84],
    ],
    // Three spikes.
    [[6, 82, 20, 30, 34, 82, 50, 12, 66, 82, 80, 30, 94, 82]],
    // Two antennae with balls.
    [[36, 88, 24, 30], [64, 88, 76, 30], circle(22, 20, 11), circle(78, 20, 11)],
    // One big curl.
    [[38, 90, 36, 52, 52, 24], spiral(62, 34, 24, 2)],
    // Antlers.
    [
      [38, 90, 26, 52, 10, 18],
      [26, 52, 44, 24],
      [18, 36, 4, 42],
      [62, 90, 74, 52, 90, 18],
      [74, 52, 56, 24],
      [82, 36, 96, 42],
    ],
  ],
  wings: [
    // A bat's.
    [[4, 58, 30, 22, 94, 10, 84, 46, 70, 36, 64, 66, 48, 52, 40, 80, 28, 62, 4, 72]],
    // Feathers.
    [
      [4, 50, 40, 20, 92, 14],
      [92, 14, 66, 34, 88, 40, 58, 52, 78, 60, 46, 68, 60, 80, 4, 66],
    ],
    // Two small loops, like a fly's.
    [circle(52, 32, 40, 18), circle(46, 68, 32, 14)],
    // A plain triangle with ribs.
    [
      [4, 60, 94, 14, 70, 86, 4, 60],
      [4, 60, 80, 54],
    ],
    // A butterfly's.
    [
      [6, 50, 34, 6, 80, 4, 92, 28, 70, 46, 6, 50, 60, 56, 82, 74, 66, 94, 30, 86, 6, 50],
      circle(62, 26, 9),
    ],
    // A bolt of lightning.
    [[4, 66, 46, 28, 48, 48, 94, 12, 70, 56, 66, 42, 30, 88, 28, 66, 4, 66]],
  ],
};

/** Plain starting shapes to draw over. None of them says what the monster had. */
const OUTLINES: Record<Part, Stroke[][]> = {
  head: [[circle(50, 50, 36)], [box(18, 18, 64, 64)], [[50, 12, 88, 84, 12, 84, 50, 12]]],
  belly: [[circle(50, 50, 38)], [box(18, 16, 64, 68)], [circle(50, 50, 26, 40)]],
  legs: [
    [box(26, 12, 16, 70), box(58, 12, 16, 70)],
    [
      [30, 12, 30, 84],
      [70, 12, 70, 84],
    ],
    [circle(28, 78, 14, 9), circle(72, 78, 14, 9)],
  ],
  tail: [
    [[6, 70, 40, 66, 70, 50, 92, 24]],
    [[6, 58, 92, 40, 6, 74]],
    [[6, 70, 56, 52], circle(72, 46, 18)],
  ],
  arms: [[[6, 50, 92, 50]], [box(6, 40, 78, 22)], [[6, 50, 56, 50], circle(72, 50, 18)]],
  horns: [
    [[36, 84, 50, 14, 64, 84]],
    [
      [22, 84, 30, 20, 44, 84],
      [56, 84, 70, 20, 78, 84],
    ],
    [arc(50, 84, 34, 50, 0.5, 1)],
  ],
  wings: [
    [[4, 60, 92, 18, 76, 82, 4, 60]],
    [circle(50, 48, 44, 26)],
    [[4, 60, 50, 16, 94, 24, 70, 50, 84, 74, 40, 62, 4, 60]],
  ],
};

const PAD = SIZE / 100;

/** The strokes of a list, written down as a phone would. `wobble` shakes the hand. */
function write(strokes: Stroke[], wobble: () => number = () => 0): string {
  return strokes
    .map((stroke) => {
      let out: string = THIN;
      for (let i = 0; i < stroke.length; i += 2) {
        out += encodePoint((stroke[i]! + wobble()) * PAD, (stroke[i + 1]! + wobble()) * PAD);
      }
      return out;
    })
    .join('');
}

/** One kind of one part. */
export function shape(part: Part, variant: number, wobble?: () => number): string {
  return write(SHAPES[part][variant]!, wobble);
}

/** The starting shapes offered for a part. */
export function outlines(part: Part): string[] {
  return OUTLINES[part].map((strokes) => write(strokes));
}

/** The drawings of a monster of the line-up. */
export function drawingsOf(monster: Monster): Drawings {
  return Object.fromEntries(
    PARTS.flatMap((part) => {
      const variant = monster[part];
      return variant === undefined ? [] : [[part, shape(part, variant)]];
    }),
  );
}

/** The size of a sewn monster. */
export const WIDTH = 1000;
export const HEIGHT = 1200;

interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where in the slot the drawing sits: 0 for the left or top, 1 for the other side. */
  at: [number, number];
  /** Drawn once, shown on both sides. */
  twice?: boolean;
}

const SLOTS: Record<Part, Slot> = {
  wings: { x: 690, y: 250, w: 300, h: 310, at: [0, 0.5], twice: true },
  tail: { x: 680, y: 820, w: 300, h: 270, at: [0, 0.5] },
  arms: { x: 700, y: 530, w: 290, h: 250, at: [0, 0.5], twice: true },
  legs: { x: 260, y: 870, w: 480, h: 320, at: [0.5, 0] },
  belly: { x: 270, y: 480, w: 460, h: 420, at: [0.5, 0.5] },
  head: { x: 270, y: 150, w: 460, h: 360, at: [0.5, 1] },
  horns: { x: 300, y: 10, w: 400, h: 170, at: [0.5, 1] },
};
/** From back to front. */
const LAYERS: Part[] = ['wings', 'tail', 'arms', 'legs', 'belly', 'head', 'horns'];

/** A drawing smaller than this share of the pad is not blown up to fill its place. */
const SMALLEST = 0.3;
const STROKE = { [THIN]: 15, [THICK]: 34 };

function bounds(lines: Line[]): { left: number; top: number; w: number; h: number } {
  const points = lines.flatMap((line) => line.points);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { left, top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}

/** One part of a sewn monster, as SVG elements. */
function place(part: Part, drawing: string): string {
  const slot = SLOTS[part];
  const lines = decodeDrawing(drawing);
  if (lines.length === 0) {
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + slot.h / 2;
    return (
      `<g data-missing="${part}" opacity="0.45">` +
      `<rect x="${slot.x + 20}" y="${slot.y + 10}" width="${slot.w - 40}" height="${slot.h - 20}" ` +
      'fill="none" stroke="currentColor" stroke-width="7" stroke-dasharray="24 20" rx="30"/>' +
      `<text x="${cx}" y="${cy + 35}" font-size="100" text-anchor="middle" fill="currentColor">?</text></g>`
    );
  }
  const { left, top, w, h } = bounds(lines);
  const least = SIZE * SMALLEST;
  const scale = Math.min(slot.w / Math.max(w, least), slot.h / Math.max(h, least));
  const dx = slot.x + (slot.w - w * scale) * slot.at[0] - left * scale;
  const dy = slot.y + (slot.h - h * scale) * slot.at[1] - top * scale;
  const drawn = lines
    .map(({ tip, points }) => {
      const to = points.map(([x, y]) => [Math.round(x * scale + dx), Math.round(y * scale + dy)]);
      if (to.length === 1) {
        return `<circle cx="${to[0]![0]}" cy="${to[0]![1]}" r="${STROKE[tip] / 2}" fill="currentColor"/>`;
      }
      return `<polyline points="${to.join(' ')}" stroke-width="${STROKE[tip]}"/>`;
    })
    .join('');
  const group =
    '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    `${drawn}</g>`;
  const mirrored = slot.twice ? `<g transform="matrix(-1 0 0 1 ${WIDTH} 0)">${group}</g>` : '';
  return `<g data-part="${part}">${group}${mirrored}</g>`;
}

/** One creature from its parts. A part that nobody drew leaves a gap with a question mark. */
export function sew(drawings: Drawings, parts: readonly Part[]): string {
  const inside = LAYERS.filter((part) => parts.includes(part))
    .map((part) => place(part, drawings[part] ?? ''))
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">${inside}</svg>`;
}

const GAP = 0.04;

/** Points along a drawing, moved and sized so that only its shape is left. */
function outlineOf(drawing: string): [number, number][] {
  const lines = decodeDrawing(drawing);
  if (lines.length === 0) return [];
  const { left, top, w, h } = bounds(lines);
  const size = Math.max(w, h, 1);
  const unit = ([x, y]: [number, number]): [number, number] => [
    (x - left - w / 2) / size,
    (y - top - h / 2) / size,
  ];
  return lines.flatMap(({ points }) => {
    const out = [unit(points[0]!)];
    for (let i = 1; i < points.length; i += 1) {
      const [ax, ay] = unit(points[i - 1]!);
      const [bx, by] = unit(points[i]!);
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / GAP);
      for (let s = 1; s <= steps; s += 1) {
        out.push([ax + ((bx - ax) * s) / steps, ay + ((by - ay) * s) / steps]);
      }
    }
    return out;
  });
}

const apart = (from: [number, number][], to: [number, number][]): number =>
  from.reduce((sum, [x, y]) => sum + Math.min(...to.map(([a, b]) => Math.hypot(a - x, b - y))), 0) /
  from.length;

/**
 * How unlike the drawings are the monster: 0 for the same shapes. A bot in front of the
 * line-up goes by this, since it sees no more than a phone shows.
 */
export function unlikeness(drawings: Drawings, monster: Monster): number {
  return PARTS.reduce((sum, part) => {
    const variant = monster[part];
    const drawn = drawings[part] ? outlineOf(drawings[part]) : [];
    if (variant === undefined || drawn.length === 0) return sum;
    const real = outlineOf(shape(part, variant));
    return sum + apart(drawn, real) + apart(real, drawn);
  }, 0);
}

/** One drawing as it was made on its pad, for a small picture of it. */
export function padSvg(drawing: string): string {
  const lines = decodeDrawing(drawing)
    .map(({ points }) => `<polyline points="${points.join(' ')}"/>`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" ` +
    `stroke="currentColor" stroke-width="110" stroke-linecap="round" stroke-linejoin="round">${lines}</svg>`
  );
}
