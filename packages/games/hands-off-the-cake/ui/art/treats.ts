/** A drawing of each treat on the table. */
import { INK, line, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

const W = 5;
const shape = (d: string, fill: string, inside = ''): string => painted(d, fill, inside, W);
const blob = (x: number, y: number, rx: number, ry: number, fill: string): string =>
  shape(smooth(ellipse(x, y, rx, ry, 14)), fill);
const dots = (points: Point[], colour: string, size = 2.6): string =>
  points.map(([x, y]) => oval(x, y, size, size, colour)).join('');
const cherry = (x: number, y: number): string =>
  line(`M${x} ${y - 6}q2 -12 12 -14`, '#3f7a35', 3) + oval(x, y, 8, 8, '#d3263d', 3.5);

/** A paper case with pleats. */
const paperCase = (colour: string): string =>
  shape('M28 58H92L82 92H38Z', colour, line('M44 62l4 26M60 62v26M76 62l-4 26', INK, 2));

/** A wedge seen from the side. */
const wedge = (side: string, top: string, layer: string): string =>
  shape('M18 52L96 30L102 72L22 90Z', side, line('M21 68L100 48', layer, 7)) +
  shape('M18 52L96 30L74 20Z', top);

const DRAWINGS: Record<string, () => string> = {
  'cherry-tart': () =>
    shape('M20 60H100L90 86H30Z', '#e0a458') +
    blob(60, 60, 40, 12, '#c4324a') +
    cherry(48, 54) +
    cherry(72, 56),
  'cream-puff': () =>
    blob(60, 72, 38, 18, '#e0a458') +
    blob(60, 58, 34, 9, '#fff6e5') +
    blob(60, 42, 34, 20, '#e8b264') +
    dots(
      [
        [48, 36],
        [64, 32],
        [74, 44],
      ],
      '#fff',
    ),
  'chocolate-cake': () => wedge('#6b3a22', '#8a4a2a', '#f3d9b1') + cherry(62, 26),
  'lemon-slice': () =>
    wedge('#f6d44a', '#fff0a0', '#fff6e5') +
    blob(70, 24, 12, 12, '#ffd83d') +
    line('M70 14v20M60 24h20', '#fff6e5', 2),
  donut: () =>
    blob(60, 62, 40, 30, '#d99043') +
    blob(60, 52, 34, 16, '#fff6e5') +
    blob(82, 68, 10, 8, '#c4324a') +
    dots(
      [
        [44, 48],
        [56, 44],
        [70, 50],
        [62, 56],
      ],
      '#e9e0d0',
    ),
  // One rope of dough: two round loops, twisted once, with both ends pressed onto the bottom.
  pretzel: () => {
    const rope = (d: string) => line(d, INK, 19) + line(d, '#c77d32', 11);
    return (
      rope(
        'M80 90C70 74 58 62 46 42C38 28 20 24 14 42C6 66 30 96 60 96C90 96 114 66 106 42C100 24 82 28 74 42C62 62 50 74 40 90',
      ) +
      // The second end lies over the first where they cross.
      line('M68 52C62 61 56 68 50 75', INK, 19) +
      line('M72 46C63 60 54 70 46 82', '#c77d32', 11) +
      dots(
        [
          [24, 33],
          [96, 33],
          [14, 60],
          [106, 60],
          [50, 96],
          [72, 95],
        ],
        '#fff',
      )
    );
  },
  waffle: () =>
    shape(
      'M28 30H92V90H28Z',
      '#e8a93f',
      line('M49 30v60M71 30v60M28 50h64M28 70h64', '#a8691f', 5),
    ) + blob(60, 32, 16, 8, '#fff6e5'),
  pudding: () =>
    blob(60, 84, 46, 10, '#fff6e5') +
    shape('M36 82C38 40 42 34 60 34C78 34 82 40 84 82Z', '#e6b84e') +
    shape('M42 48C44 28 76 28 78 48q-6 10 -12 0q-6 12 -12 0q-6 10 -12 0Z', '#8a4a20') +
    line('M26 56q-8 8 0 18M94 56q8 8 0 18', INK, 3),
  macaron: () =>
    blob(60, 72, 34, 14, '#f590b4') +
    blob(60, 60, 32, 6, '#fff6e5') +
    blob(60, 46, 34, 15, '#f7a4c2'),
  cupcake: () =>
    paperCase('#4ab7a0') +
    blob(60, 56, 36, 14, '#f7a4c2') +
    blob(60, 42, 26, 12, '#f7a4c2') +
    cherry(60, 27),
  'cinnamon-bun': () =>
    blob(60, 62, 42, 30, '#d99043') +
    line('M60 62q8 -2 6 -9q-12 -8 -20 4q-4 18 20 18q28 -4 22 -24q-12 -18 -46 -10', '#7a3b14', 6) +
    line('M34 48q14 16 26 2t30 6', '#fff6e5', 5),
  cheesecake: () => wedge('#f8e7ae', '#fff3cc', '#e8c45e') + blob(68, 24, 13, 7, '#8a2f6b'),
  eclair: () =>
    shape('M16 62C16 44 104 44 104 62C104 82 16 82 16 62Z', '#e0a458') +
    shape(
      'M22 58C26 42 94 42 98 58q-12 -4 -20 6q-10 -10 -20 0q-12 -10 -22 0q-6 -8 -14 -6Z',
      '#5a2f1c',
    ),
  brigadeiro: () =>
    paperCase('#f7a4c2') +
    blob(60, 50, 26, 24, '#5a2f1c') +
    dots(
      [
        [48, 40],
        [62, 34],
        [72, 48],
        [56, 52],
        [68, 62],
        [46, 58],
      ],
      '#c98d5a',
    ),
  strudel: () =>
    shape(
      'M14 66C24 38 96 34 106 56C104 80 30 92 14 66Z',
      '#dd9a44',
      line('M38 48l8 28M58 44l8 30M78 44l8 24', '#a8691f', 4),
    ) +
    dots(
      [
        [30, 56],
        [50, 52],
        [70, 50],
        [92, 56],
      ],
      '#fff',
      3,
    ),
  'ice-cream': () =>
    shape('M40 60H80L60 100Z', '#e0a458', line('M48 62l20 26M72 62l-20 26', '#a8691f', 2.5)) +
    shape(
      'M32 56C28 14 92 14 88 56q-4 14 -10 2q-6 22 -12 2q-8 14 -14 0q-6 8 -10 0q-8 8 -10 -4Z',
      '#f590b4',
    ) +
    oval(84, 82, 4, 6, '#f590b4', 2.5),
  meringue: () =>
    shape(
      'M24 82C16 62 34 60 38 58C32 42 48 40 52 38C50 24 62 20 68 14C66 30 84 36 76 52C92 52 104 68 96 82Z',
      '#fff6e5',
      line('M38 58q20 8 38 -6M52 38q12 6 24 0', '#d9c9a8', 3),
    ),
  cookie: () =>
    blob(60, 60, 40, 36, '#d9a05b') +
    dots(
      [
        [46, 48],
        [70, 44],
        [60, 64],
        [80, 66],
        [44, 74],
      ],
      '#5a2f1c',
      5,
    ),
  pancakes: () =>
    [82, 68, 54, 40].map((y) => blob(60, y, 38, 9, '#e8a93f')).join('') +
    shape('M38 38C40 26 80 26 82 38q-2 20 -10 4q-10 8 -20 0q-6 14 -14 -4Z', '#9a4a12') +
    shape('M52 28h16v10H52Z', '#ffd83d'),
  'honey-cake': () =>
    wedge('#c9822f', '#e8a93f', '#f3d9b1') +
    line('M28 50q14 -8 24 -2t30 -12', '#ffd83d', 6) +
    oval(52, 62, 4, 7, '#ffd83d', 2),
};

/** A square drawing. A treat that has none, from a host's own list, is a plain bun. */
export function treatSvg(id: string): string {
  const draw = DRAWINGS[id] ?? (() => blob(60, 64, 38, 28, '#d99043'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 110" aria-hidden="true">${draw()}</svg>`;
}

export const TREAT_IDS = Object.keys(DRAWINGS);

/** A treat placed inside a bigger drawing. */
export const treatAt = (id: string, x: number, y: number, size: number): string =>
  treatSvg(id).replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
