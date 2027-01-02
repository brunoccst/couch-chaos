/** The building site: the furniture, scenery, icon and introduction pictures. */
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';
import type { Kind } from '../src/wishes.ts';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

const SKY = '#9fd8f5';
const ORANGE = '#ff8c1a';
const YELLOW = '#ffd23f';
const STEEL = '#5c7a92';
const DIRT = '#a8774a';
const WHITE = '#ffffff';

const box = (x: number, y: number, w: number, h: number, fill: string, width = 5): string =>
  painted(`M${x} ${y}h${w}v${h}h${-w}Z`, fill, '', width);

/** Each piece stands on the bottom of a 100 by 80 box. */
const FURNITURE: Record<Kind, string> = {
  piano:
    box(8, 14, 84, 50, '#3b2d52') +
    box(14, 42, 72, 12, WHITE, 4) +
    line('M26 44v8M38 44v8M50 44v8M62 44v8M74 44v8', INK, 4) +
    line('M16 64v13M84 64v13', INK, 7),
  bathtub:
    painted('M6 36H94Q92 68 70 68H30Q8 68 6 36Z', WHITE, '', 5) +
    box(3, 30, 94, 10, '#d5edf7', 4) +
    line('M26 68l-6 9M74 68l6 9', INK, 7) +
    line('M76 30V14H64', INK, 6) +
    oval(30, 24, 9, 9, '#d5edf7', 3) +
    oval(46, 20, 7, 7, '#d5edf7', 3),
  sofa:
    box(14, 22, 72, 28, '#d9486b') +
    box(6, 40, 88, 26, '#e8637f') +
    box(3, 30, 16, 36, '#d9486b') +
    box(81, 30, 16, 36, '#d9486b') +
    line('M50 40v26', INK, 4) +
    line('M14 66v11M86 66v11', INK, 7),
  fridge:
    box(28, 4, 44, 70, '#bfe6d8') +
    line('M28 30h44', INK, 5) +
    line('M36 14v9M36 38v14', INK, 6) +
    line('M34 74v4M66 74v4', INK, 7),
  lamp:
    painted('M30 34L40 8H60L70 34Z', YELLOW, '', 5) +
    line('M50 34v38', INK, 7) +
    oval(50, 72, 18, 6, STEEL, 4),
};

export const furniture = (kind: Kind): string => svg('0 0 100 80', FURNITURE[kind]);

const cone = (x: number, y: number): string =>
  painted(`M${x - 34} ${y}L${x - 9} ${y - 90}H${x + 9}L${x + 34} ${y}Z`, ORANGE, '', 5) +
  line(`M${x - 22} ${y - 40}h44`, WHITE, 14) +
  box(x - 48, y, 96, 16, ORANGE);

const bricks = (x: number, y: number, across: number, up: number): string =>
  Array.from({ length: up }, (_, row) =>
    Array.from({ length: across }, (_, i) =>
      box(x + i * 78 + (row % 2) * 38, y - row * 36, 74, 32, '#c75b3a', 4),
    ).join(''),
  ).join('');

/** A crane with a hook, and a cloud or two. */
export const backdrop = (): string =>
  svg(
    '0 0 1920 1200',
    `<rect width="1920" height="1200" fill="${SKY}"/>` +
      [
        [330, 150, 130],
        [430, 130, 90],
        [1240, 230, 140],
        [1360, 250, 90],
      ]
        .map(([x, y, r]) => oval(x!, y!, r!, r! * 0.46, WHITE))
        .join('') +
      // The mast, the arm and the hook.
      box(1700, 150, 56, 830, YELLOW, 7) +
      line('M1700 200l56 90-56 90 56 90-56 90 56 90-56 90 56 90-56 90', INK, 5) +
      box(1040, 96, 860, 40, YELLOW, 7) +
      box(1820, 136, 80, 90, STEEL, 7) +
      line('M1560 136v150', INK, 6) +
      painted('M1560 286q-36 20-18 52q24 28 46-6', 'none', '', 10) +
      painted('M0 960Q480 930 960 955T1920 945V1200H0Z', DIRT, '', 7) +
      bricks(40, 1150, 5, 4) +
      bricks(1420, 1170, 4, 3) +
      cone(470, 1100) +
      cone(1480, 1090) +
      // Scaffolding at the side.
      line(
        'M60 960V360M230 960V360M60 360h170M60 560h170M60 760h170M60 560l170-200M60 760l170-200M60 960l170-200',
        STEEL,
        16,
      ),
  );

const inner = (x: number, y: number, w: number, h: number, picture: string): string =>
  picture.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" height="${h}" `);

/** A leaning pile of three things. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', SKY, '', 4) +
      box(10, 82, 80, 9, ORANGE, 3) +
      inner(22, 52, 44, 35, furniture('piano')) +
      `<g transform="rotate(9 50 55)">${inner(34, 30, 40, 32, furniture('sofa'))}</g>` +
      `<g transform="rotate(18 55 30)">${inner(44, 6, 36, 29, furniture('bathtub'))}</g>`,
  );

const plank = (x: number, y: number, w: number): string => box(x, y, w, 10, ORANGE, 4);

const phone = (x: number): string =>
  box(x, 14, 100, 172, '#11395a') + box(x + 10, 30, 80, 126, '#e8f6ff', 3);

const STEPS: Record<string, number> = { build: 0, lean: 1, wish: 2, guess: 3 };

export function introSvg(stepId: string): string {
  const step = STEPS[stepId] ?? 0;
  const pictures = [
    inner(20, 50, 100, 80, furniture('sofa')) +
      inner(150, 40, 100, 80, furniture('piano')) +
      inner(280, 50, 100, 80, furniture('lamp')) +
      line('M60 150h70M340 150h-70M110 135l22 15l-22 15M290 135l-22 15l22 15', INK, 8),
    `<g transform="rotate(14 200 180)">${
      plank(90, 176, 220) +
      inner(210, 120, 70, 56, furniture('piano')) +
      plank(120, 112, 180) +
      inner(200, 56, 70, 56, furniture('bathtub')) +
      inner(140, 60, 62, 50, furniture('fridge'))
    }</g>`,
    phone(150) +
      painted('M200 60l10 22l24 3l-18 16l5 24l-21-12l-21 12l5-24l-18-16l24-3Z', YELLOW, '', 4) +
      line('M176 136h48', INK, 6),
    inner(30, 70, 90, 72, furniture('bathtub')) +
      painted('M160 40h80v60h-36l-22 24l4-24h-26Z', WHITE, '', 5) +
      line('M188 58q12-14 24 0q4 10-12 14v8M200 90v2', INK, 6) +
      inner(280, 70, 90, 72, furniture('sofa')),
  ];
  return svg('0 0 400 200', pictures[step]!);
}
