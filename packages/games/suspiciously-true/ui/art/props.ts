/** Things from the detective's office, shared by its scenery and its icon. */
import { line, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';

export const INK = '#21162b';

export const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

export const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

export const blob = (x: number, y: number, rx: number, ry: number): string =>
  smooth(ellipse(x, y, rx, ry, 14));

/** A magnifying glass with its handle down to the right. */
export const lens = (x: number, y: number, s: number, inside = ''): string =>
  painted(
    `M${x + s * 0.55} ${y + s * 0.85}L${x + s * 1.75} ${y + s * 2.05}Q${x + s * 2.05} ${y + s * 2} ${x + s * 2} ${y + s * 1.7}L${x + s * 0.85} ${y + s * 0.55}Z`,
    '#8c4a22',
  ) +
  painted(blob(x, y, s * 1.08, s * 1.08), '#e0a92c') +
  painted(blob(x, y, s * 0.84, s * 0.84), '#d8f1ea', inside, 5) +
  line(
    `M${x - s * 0.55} ${y - s * 0.12}q${s * 0.06} ${-s * 0.4} ${s * 0.42} ${-s * 0.46}`,
    '#fff',
    s * 0.11,
  );

/** A detective's hat, about 180 wide around the middle of its brim. */
export const hat = (colour: string, band: string): string =>
  painted(
    'M-86 6Q0 34 86 4Q96 -12 60 -10Q58 -66 22 -62Q0 -50 -22 -62Q-60 -62 -60 -8Q-98 -10 -86 6Z',
    colour,
    `<path d="M-60 -12Q0 8 60 -14L59 -28Q0 -8 -60 -26Z" fill="${band}"/>`,
    7,
  );

export const place = (x: number, y: number, scale: number, content: string, turn = 0): string =>
  `<g transform="translate(${x} ${y}) scale(${scale}) rotate(${turn})">${content}</g>`;
