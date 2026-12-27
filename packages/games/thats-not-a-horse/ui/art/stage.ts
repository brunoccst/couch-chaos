/** That's Not a Horse is played in a paint-splashed studio. */
import { line, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { blob, box, INK, place, repeat, splat, wrongHorse } from './props.ts';

// Painted and not clipped: large clipped areas can freeze the tablet app.
const shape = (_id: string, d: string, fill: string, inside = ''): string =>
  painted(d, fill, inside);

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
      INK,
      size * 0.035,
    ) +
    shape(`${id}-ledge`, box(x - size * 0.08, y + size * 1.25, size * 1.16, size * 0.1), '#b77b45')
  );
}

/** A run of paint down from the top edge. */
function drips(x: number, width: number, colour: string, ends: number[]): string {
  const step = width / ends.length;
  const high = Math.min(...ends) * 0.55;
  const tongues = ends
    .map((end) => {
      return `V${end}q${-step * 0.3} 26 ${-step * 0.6} 0V${high}q${-step * 0.2} -12 ${-step * 0.4} 0`;
    })
    .join('');
  return shape('drip', `M${x} -20H${x + width}V${ends[0]}${tongues}Z`, colour);
}

export function stageSvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#7fd0ee"/>` +
    repeat(11, (i) => line(`M-20 ${i * 66 + 30}q330 -26 660 0t660 0`, '#8fdaf4', 26));
  const window =
    shape('frame-out', 'M960 36H1236L1262 262H940Z', '#fff7df') +
    shape('sky', 'M978 54H1218L1240 244H962Z', '#d9f5ff', oval(1160, 118, 34, 34, '#ffd23f')) +
    line('M1098 54L1101 244M969 148H1229', INK, 13) +
    line('M1098 54L1101 244M969 148H1229', '#fff7df', 7);
  const picture =
    shape('gold', box(34, 150, 186, 160), '#f2b01e') +
    shape('paper', box(54, 170, 146, 120), '#ffe9f0') +
    place(122, 242, 0.56, wrongHorse());
  const floor =
    shape('floor', box(-30, 690, 1340, 140), '#e2a35c') +
    line('M0 728H1280M0 772H1280M210 692V728M560 728V772M900 692V728M1130 728V772', '#bd7c39', 5) +
    splat(430, 752, 24, '#7a4bc2', 2) +
    splat(820, 770, 20, '#e5463b') +
    splat(640, 730, 14, '#22a06b', 3);
  const brushes = [
    [-22, -28, '#e5463b'],
    [2, 4, '#2a6fdb'],
    [24, 30, '#22a06b'],
  ] as const;
  const jar = place(
    1160,
    680,
    1,
    brushes
      .map(
        ([x, turn, colour]) =>
          `<g transform="translate(${x} -40) rotate(${turn})">` +
          line('M0 0V-90', INK, 15) +
          line('M0 0V-90', '#d99a52', 8) +
          shape('ferrule', box(-9, -112, 18, 22), '#c7ced6') +
          shape('tip', 'M-10 -112Q-16 -140 2 -158Q14 -138 10 -112Z', colour) +
          '</g>',
      )
      .join('') +
      shape(
        'jar',
        'M-48 -50H48L40 46H-40Z',
        '#fff7df',
        '<path d="M-46 -20Q0 -6 45 -20L43 6Q0 20 -44 6Z" fill="#7a4bc2"/>',
      ),
  );
  const palette = place(
    116,
    692,
    1,
    shape(
      'palette',
      smooth([
        [-88, 6],
        [-60, -38],
        [0, -50],
        [66, -40],
        [90, 0],
        [62, 36],
        [24, 28],
        [4, 44],
        [-50, 42],
      ]),
      '#d99a52',
    ) +
      oval(30, 8, 13, 9, '#7a4a20', 4) +
      [
        [-58, -4, '#e5463b'],
        [-34, -26, '#ffd23f'],
        [2, -32, '#22a06b'],
        [40, -24, '#2a6fdb'],
        [-36, 20, '#7a4bc2'],
      ]
        .map(([x, y, colour]) =>
          shape('daub', blob(x as number, y as number, 14, 11, 8), colour as string),
        )
        .join(''),
  );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    window +
    picture +
    drips(300, 150, '#e5463b', [92, 60, 116]) +
    drips(560, 170, '#ffd23f', [70, 128, 84]) +
    drips(780, 120, '#7a4bc2', [104, 64]) +
    floor +
    jar +
    palette +
    `</svg>`
  );
}
