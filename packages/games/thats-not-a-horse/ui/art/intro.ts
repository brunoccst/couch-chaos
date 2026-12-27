/** One picture for each step of the introduction. */
import { castSvg, type Expression } from '@couch-chaos/web/art/cast';
import { inked, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';
import { easelPart } from './stage.ts';

const piece = (id: string, d: string, fill: string): string =>
  inked(`sketch-intro-${id}`, d, fill, '', { width: 5 });

/** A title card, with a line of writing on it. */
const card = (x: number, y: number, id: string): string =>
  piece(id, `M${x} ${y}L${x + 110} ${y - 4}L${x + 113} ${y + 40}L${x + 3} ${y + 44}Z`, '#fff6e5') +
  `<rect class="type" x="${x + 15}" y="${y + 16}" width="78" height="8" rx="4" fill="#21162b"/>`;

/** A character placed inside a bigger drawing. */
const actor = (seat: number, x: number, y: number, size: number, mood: Expression) =>
  castSvg(seat, mood, `sketch-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  // The artist is proud; the drawing is what it is.
  draw: () => picture(actor(4, 40, 30, 165, 'done') + easelPart('draw', 240, 20, 90)),
  title: () =>
    picture(
      easelPart('title', 30, 20, 90) +
        card(170, 30, 'a') +
        card(250, 90, 'b') +
        card(180, 145, 'c'),
    ),
  find: () =>
    picture(
      actor(0, 30, 40, 160, 'shocked') +
        card(230, 50, 'd') +
        card(230, 115, 'e') +
        `<text class="pop" x="370" y="110" text-anchor="middle" font-size="64" font-weight="700" fill="#ffc857">?</text>`,
    ),
  score: () =>
    picture(
      actor(3, 100, 35, 165, 'cheer') +
        actor(5, 265, 80, 115, 'sad') +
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
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['draw']!)();
}
