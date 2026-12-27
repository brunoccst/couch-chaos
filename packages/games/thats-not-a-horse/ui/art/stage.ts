/** That's Not a Horse is played in a paint-splashed studio. */
import { inked, line, oval, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const shape = (id: string, d: string, fill: string, inside = ''): string =>
  inked(`sketch-${id}`, d, fill, inside, {
    width: 7,
    drop: [3, 4],
    shadow: { offset: [-16, -14], opacity: 0.22 },
  });

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** An easel with a doodle that might be anything. */
export function easelPart(id: string, x: number, y: number, size: number): string {
  const at = (dx: number, dy: number) => `${x + dx * size} ${y + dy * size}`;
  return (
    line(
      `M${at(0.5, 0)}L${at(0.05, 2)}M${at(0.5, 0)}L${at(0.95, 2)}M${at(0.5, 0.2)}L${at(0.6, 2)}`,
      '#8c5a30',
      size * 0.09,
    ) +
    shape(`${id}-canvas`, box(x, y + size * 0.25, size, size), '#fffdf7') +
    line(
      `M${at(0.2, 0.95)}q${size * 0.1} ${-size * 0.55} ${size * 0.35} ${-size * 0.3}t${size * 0.25} ${-size * 0.1}l${size * 0.02} ${size * 0.45}M${at(0.35, 0.8)}l${-size * 0.05} ${size * 0.3}M${at(0.65, 0.75)}l${size * 0.05} ${size * 0.3}`,
      '#21162b',
      size * 0.035,
    ) +
    shape(`${id}-ledge`, box(x - size * 0.08, y + size * 1.25, size * 1.16, size * 0.1), '#b77b45')
  );
}

const splat = (id: string, x: number, y: number, radius: number, colour: string): string =>
  shape(id, smooth(ellipse(x, y, radius, radius * 0.8, 9)), colour) +
  repeat(3, (i) =>
    oval(x + radius * (1.2 + i * 0.35), y - radius * (0.7 - i * 0.6), 7, 7, colour, 4),
  );

export function stageSvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#6b3f5e"/>` +
    repeat(9, (i) => line(`M0 ${i * 80 + 30}H1280`, '#74486a', 10));
  const floor =
    shape('floor', box(-30, 650, 1340, 180), '#b77b45') +
    line('M0 700H1280M0 752H1280M260 650V700M760 700V752M1020 650V700M420 752V800', '#8c5a30', 5);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    splat('red', 90, 130, 46, '#d8452c') +
    splat('teal', 1150, 210, 38, '#2f8f8b') +
    splat('gold', 1190, 70, 26, '#ffc857') +
    floor +
    easelPart('corner', 34, 420, 150) +
    `</svg>`
  );
}
