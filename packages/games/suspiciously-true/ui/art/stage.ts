/** Suspiciously True is played in a museum of doubtful facts. */
import { inked, line, oval, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const shape = (id: string, d: string, fill: string, inside = ''): string =>
  inked(`case-${id}`, d, fill, inside, {
    width: 7,
    drop: [3, 4],
    shadow: { offset: [-16, -14], opacity: 0.22 },
  });

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

const mark = (x: number, y: number, size: number, colour: string): string =>
  line(
    `M${x - size * 0.5} ${y - size * 0.55}q0 ${-size * 0.45} ${size * 0.5} ${-size * 0.45}t${size * 0.5} ${size * 0.45}q0 ${size * 0.3} ${-size * 0.3} ${size * 0.5}t${-size * 0.2} ${size * 0.45}`,
    colour,
    size * 0.22,
  ) + oval(x, y + size * 0.4, size * 0.13, size * 0.13, colour, 4);

/** A framed exhibit that nobody is sure about. */
const frame = (id: string, x: number, y: number, w: number, h: number): string =>
  shape(id, box(x, y, w, h), '#ffc857') +
  shape(`${id}-in`, box(x + 16, y + 16, w - 32, h - 32), '#fff6e5') +
  mark(x + w / 2, y + h / 2, h * 0.34, '#8e2f3c');

/** A magnifying glass, leaning on the frame of the page. */
export function glassSvgPart(id: string, x: number, y: number, size: number): string {
  const points: Point[] = ellipse(x, y, size, size, 14);
  return (
    shape(
      `${id}-handle`,
      `M${x + size * 0.6} ${y + size * 0.75}L${x + size * 1.7} ${y + size * 1.95}L${x + size * 1.4} ${y + size * 2.2}L${x + size * 0.35} ${y + size * 0.95}Z`,
      '#8c5a30',
    ) +
    shape(`${id}-rim`, smooth(points), '#c9a14a') +
    shape(`${id}-lens`, smooth(ellipse(x, y, size * 0.76, size * 0.76, 14)), '#bfe6e2') +
    line(
      `M${x - size * 0.45} ${y - size * 0.1}q${size * 0.05} ${-size * 0.4} ${size * 0.4} ${-size * 0.45}`,
      '#fff',
      size * 0.1,
    )
  );
}

export function stageSvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#23484f"/>` +
    repeat(17, (i) => line(`M${i * 80 + 20} 0V650`, '#2b565e', 26));
  const floor =
    shape('floor', box(-30, 650, 1340, 180), '#b77b45') +
    repeat(18, (i) =>
      i % 2 ? '' : `<path d="M${i * 80 - 60} 660h80l-20 140h-80Z" fill="#8c5a30"/>`,
    );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    frame('left', 24, 80, 170, 210) +
    frame('right', 1086, 120, 170, 190) +
    floor +
    glassSvgPart('corner', 90, 520, 74) +
    `</svg>`
  );
}
