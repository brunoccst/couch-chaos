/** The lost-property office: scenery, icon and introduction pictures. */
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';
import { drawingsOf, sew } from '../src/monster.ts';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

const ORANGE = '#ff9d2e';
const CREAM = '#fff4e0';

/** A suitcase with a handle and two straps. */
const suitcase = (x: number, y: number, w: number, h: number, colour: string): string =>
  painted(`M${x + w * 0.35} ${y}v-30h${w * 0.3}v30`, 'none', '', 8) +
  painted(`M${x} ${y}h${w}v${h}h-${w}Z`, colour, '', 6) +
  line(`M${x + w * 0.2} ${y}v${h}M${x + w * 0.8} ${y}v${h}`, INK, 6);

/** A furled umbrella, handle down. */
const umbrella = (x: number, y: number, colour: string): string =>
  painted(`M${x} ${y}l34 150h-68Z`, colour, '', 5) +
  line(`M${x} ${y + 150}v60q0 24 -26 24`, INK, 8);

const tag = (x: number, y: number): string =>
  line(`M${x} ${y}q-20 40 10 70`, INK, 3) +
  painted(`M${x - 14} ${y + 70}h50l22 30l-22 30h-50Z`, ORANGE, '', 4) +
  oval(x + 38, y + 100, 5, 5, CREAM, 3);

const shelf = (y: number): string => painted(`M0 ${y}H1920v34H0Z`, '#8a6a4a', '', 5);

export const backdrop = (): string => {
  const COLOURS = ['#c25b4a', '#5d8f86', '#d9a441', '#7a6a9b', '#6d8a4e', '#b6779a'];
  const cases = (y: number, shift: number) =>
    Array.from({ length: 8 }, (_, i) =>
      i % 3 === 2
        ? umbrella(i * 240 + 130 + shift, y - 240, COLOURS[(i + shift) % 6]!)
        : suitcase(
            i * 240 + 40 + shift,
            y - 110 - (i % 2) * 30,
            180,
            110 + (i % 2) * 30,
            COLOURS[(i + shift) % 6]!,
          ) + (i % 2 ? tag(i * 240 + 150 + shift, y - 90) : ''),
    ).join('');
  return svg(
    '0 0 1920 1200',
    '<rect width="1920" height="1200" fill="#6b7c8f"/>' +
      cases(300, 0) +
      shelf(300) +
      cases(660, 60) +
      shelf(660) +
      painted('M0 960H1920V1200H0Z', '#3f4d5c') +
      painted('M0 940H1920v40H0Z', '#8a6a4a', '', 5),
  );
};

/** A luggage tag with a one-eyed monster on it. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', '#546577', '', 4) +
      painted('M28 16H72L86 34V90H14V34Z', ORANGE, '', 4) +
      oval(50, 28, 6, 6, '#546577', 3) +
      painted('M30 78Q22 44 50 42Q78 44 70 78L62 70L56 80L50 70L44 80L38 70Z', CREAM, '', 4) +
      oval(50, 58, 10, 11, '#fff', 3) +
      oval(52, 60, 4, 5, INK) +
      line('M36 46L28 38M64 46L72 38', INK, 4),
  );

const STEPS: Record<string, number> = { missing: 0, look: 1, draw: 2, find: 3 };

export function introSvg(stepId: string): string {
  const step = STEPS[stepId] ?? 0;
  const creature = (x: number, monster: Parameters<typeof drawingsOf>[0]) =>
    sew(drawingsOf(monster), ['head', 'belly', 'legs', 'tail']).replace(
      '<svg ',
      `<svg x="${x}" y="10" width="150" height="180" color="${INK}" `,
    );
  const card = (x: number) => painted(`M${x} 6h156v188h-156Z`, CREAM, '', 4);
  const one = { head: 0, belly: 0, legs: 0, tail: 0 };
  const pictures = [
    card(122) +
      oval(200, 100, 46, 56, '#c9c0b0', 4) +
      line('M185 82q15-16 30 0q0 18-15 24v12', INK, 8) +
      oval(200, 134, 5, 5, INK),
    card(122) + creature(125, one),
    card(122) + creature(125, one) + line('M122 66h156M122 120h156M122 158h156', ORANGE, 5),
    card(30) +
      creature(33, { head: 1, belly: 0, legs: 0, tail: 0 }) +
      card(214) +
      creature(217, one) +
      painted('M190 90l10 20l20 -34', 'none', '', 8),
  ];
  return svg('0 0 400 200', pictures[step]!);
}
