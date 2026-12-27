/**
 * The drawing kit of the cartoon look: brush lines, inked shapes, rubber limbs, gloves and
 * slippers, all as SVG text. The same input always gives the same drawing.
 */
import type { Point } from './paper.ts';

export const INK = '#21162b';

export const round = (value: number): number => Math.round(value * 10) / 10;

/** A smooth curve through the points. A larger `tension` gives sharper corners. */
export function smooth(points: Point[], closed = true, tension = 6): string {
  const count = points.length;
  const at = (i: number): Point =>
    points[closed ? (i + count) % count : Math.max(0, Math.min(count - 1, i))]!;
  let d = `M${round(at(0)[0])} ${round(at(0)[1])}`;
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d +=
      `C${round(b[0] + (c[0] - a[0]) / tension)} ${round(b[1] + (c[1] - a[1]) / tension)} ` +
      `${round(c[0] - (e[0] - b[0]) / tension)} ${round(c[1] - (e[1] - b[1]) / tension)} ` +
      `${round(c[0])} ${round(c[1])}`;
  }
  return closed ? `${d}Z` : d;
}

export const line = (d: string, colour: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

export const oval = (
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
  outline = 0,
): string =>
  `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}" fill="${fill}"` +
  (outline ? ` stroke="${INK}" stroke-width="${outline}"` : '') +
  '/>';

/** A brush line through the points: thin at both ends and fat in the middle. */
export function brush(points: Point[], width: number, colour = INK): string {
  const at = (i: number): Point => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const path: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let step = 0; step < 5; step++) {
      const t = step / 5;
      const spline = (q: 0 | 1): number =>
        0.5 *
        (2 * b[q] +
          (c[q] - a[q]) * t +
          (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t +
          (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t ** 3);
      path.push([spline(0), spline(1)]);
    }
  }
  path.push(at(points.length - 1));
  const left: Point[] = [];
  const right: Point[] = [];
  path.forEach(([x, y], i) => {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = (width / 2) * (0.22 + 0.78 * Math.sin((Math.PI * i) / (path.length - 1)));
    const nx = (-(b[1] - a[1]) / length) * half;
    const ny = ((b[0] - a[0]) / length) * half;
    left.push([x + nx, y + ny]);
    right.unshift([x - nx, y - ny]);
  });
  return `<path d="${smooth([...left, ...right])}" fill="${colour}"/>`;
}

/**
 * An inked shape for full-screen scenery. It clips nothing: large clipped areas are slow
 * enough on a weak graphics chip to freeze the tablet app.
 */
export function painted(d: string, fill: string, inside = '', width = 7): string {
  return (
    `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" transform="translate(3 4)"/>` +
    `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>` +
    inside +
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width * 0.7}"/>`
  );
}

export interface Inking {
  /** Width of the outline. */
  width?: number;
  /** How far the heavier line underneath is moved, to the right and down. */
  drop?: Point;
  /** How far the shadow inside the shape is moved, and how dark it is. Zero is no shadow. */
  shadow?: { offset: Point; opacity: number };
}

/**
 * A shape with a loaded-brush outline, heavier underneath and to the right, and a shadow along
 * that side. `inside` is clipped to the shape, so `id` must be unique on the page.
 */
export function inked(
  id: string,
  d: string,
  fill: string,
  inside = '',
  { width = 6, drop = [2.5, 3], shadow = { offset: [-15, -11], opacity: 0.24 } }: Inking = {},
): string {
  const shade = shadow.opacity
    ? `<path d="M-200 -200H400V400H-200Z${d}" fill-rule="evenodd" fill="${INK}" opacity="${shadow.opacity}" transform="translate(${shadow.offset.join(' ')})"/>`
    : '';
  return (
    `<clipPath id="${id}"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${INK}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" transform="translate(${drop.join(' ')})"/>` +
    `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"/>` +
    `<g clip-path="url(#${id})">${inside}${shade}</g>` +
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${width * 0.7}"/>`
  );
}

/** A rubber hose of an arm or leg, without joints. */
export function limb(points: Point[], width: number, colour: string): string {
  const d = smooth(points, false);
  return line(d, INK, width + 8) + line(d, colour, width);
}

export type HandShape = 'open' | 'fist' | 'point' | 'mitt';

const FINGERS: Record<HandShape, number[]> = {
  open: [-62, -22, 14, 50],
  fist: [],
  point: [0],
  mitt: [-14, 10],
};

export function hand(x: number, y: number, turn: number, shape: HandShape, colour: string): string {
  const thumb = shape === 'open' ? -104 : -78;
  const fingers = [...FINGERS[shape].map((angle) => [angle, 23]), [thumb, 17]]
    .map(([angle, length]) => {
      const radians = (angle! * Math.PI) / 180;
      return `M0 0L${round(Math.cos(radians) * length!)} ${round(Math.sin(radians) * length!)}`;
    })
    .join('');
  return (
    `<g transform="translate(${round(x)} ${round(y)}) rotate(${turn})">` +
    line(fingers, INK, 18) +
    `<circle r="17" fill="${INK}"/>` +
    line(fingers, colour, 10.5) +
    `<circle r="13" fill="${colour}"/>` +
    (shape === 'fist' ? line('M4 -8q8 3 7 9M1 -1q8 2 6 8', INK, 2.6) : '') +
    '</g>'
  );
}

/** A slipper with a bobble. `side` is -1 for the left foot and 1 for the right. */
export function slipper(
  id: string,
  x: number,
  y: number,
  side: -1 | 1,
  colour: string,
  turn = 0,
): string {
  return (
    `<g transform="translate(${round(x)} ${round(y)}) rotate(${turn}) scale(${side} 1)">` +
    inked(
      id,
      'M-14 -12C-22 -10 -22 10 -12 11L34 12C50 11 50 -10 32 -15C18 -19 12 -10 2 -12C-4 -14 -8 -14 -14 -12Z',
      colour,
      oval(4, -12, 17, 8, '#fff'),
      { width: 5, shadow: { offset: [-4, -6], opacity: 0.24 } },
    ) +
    oval(33, -15, 8, 8, '#fff', 3.5) +
    '</g>'
  );
}

export const drop = (x: number, y: number, turn: number, size = 1): string =>
  `<path d="M0 -15C9 -2 10 9 0 11C-10 9 -9 -2 0 -15Z" fill="#aee4f5" stroke="${INK}" stroke-width="3.5" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})"/>`;
