/** One picture for each step of the introduction. */
import { castSvg, type Expression } from '@couch-chaos/web/art/cast';
import { inked, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';
import { glassSvgPart } from './stage.ts';

const piece = (id: string, d: string, fill: string): string =>
  inked(`case-intro-${id}`, d, fill, '', { width: 5 });

/** An answer card, with lines of writing on it. */
const card = (x: number, y: number, id: string, lines = 2): string =>
  piece(id, `M${x} ${y}L${x + 100} ${y - 4}L${x + 104} ${y + 66}L${x + 3} ${y + 70}Z`, '#fff6e5') +
  Array.from(
    { length: lines },
    (_, i) =>
      `<rect class="type" x="${x + 15}" y="${y + 18 + i * 17}" width="${70 - i * 18}" height="8" rx="4" fill="#21162b"/>`,
  ).join('');

/** A character placed inside a bigger drawing. */
const actor = (seat: number, x: number, y: number, size: number, mood: Expression) =>
  castSvg(seat, mood, `case-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  // One invents something, very pleased with itself.
  lie: () => picture(actor(5, 20, 25, 165, 'done') + card(215, 56, 'lie', 3)),
  // Which of these is it?
  find: () =>
    picture(
      card(60, 70, 'one') +
        card(180, 55, 'two') +
        card(260, 110, 'three') +
        `<g class="pop">${glassSvgPart('intro', 205, 85, 40)}</g>`,
    ),
  score: () =>
    picture(
      actor(1, 90, 35, 165, 'cheer') +
        actor(7, 260, 75, 120, 'shocked') +
        [
          [50, 60],
          [330, 40],
          [60, 150],
        ]
          .map(
            ([x, y], i) =>
              `<g class="pop">${piece(`coin${i}`, smooth(ellipse(x!, y!, 22, 22, 12)), '#ffc857')}</g>`,
          )
          .join(''),
    ),
  // Two cannot keep a straight face.
  laugh: () => picture(actor(2, 50, 30, 165, 'cheer') + actor(6, 220, 50, 140, 'cheer')),
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['lie']!)();
}
