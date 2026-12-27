/** One picture for each step of the introduction. */
import { castSvg, type Expression } from '@couch-chaos/web/art/cast';
import { inked } from '@couch-chaos/web/art/ink';
import { maskPart } from './mask.ts';

/** A character placed inside a bigger drawing. */
const actor = (seat: number, x: number, y: number, size: number, mood: Expression) =>
  castSvg(seat, mood, `masks-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const card = (x: number, y: number, id: string): string =>
  inked(`masks-intro-${id}`, `M${x} ${y}h104v70h-104Z`, '#e6eaf4', '', { width: 5 }) +
  `<path d="M${x + 16} ${y + 24}h70M${x + 16} ${y + 44}h46" stroke="#141c46" stroke-width="8" stroke-linecap="round"/>`;

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  answer: () => picture(actor(4, 30, 25, 165, 'done') + card(220, 60, 'one')),
  // One hides behind another's face.
  frame: () =>
    picture(
      actor(1, 60, 30, 160, 'cheer') +
        maskPart(145, 90, 100, '#c9d2e6') +
        actor(6, 250, 45, 140, 'shocked'),
    ),
  match: () =>
    picture(
      card(20, 30, 'two') +
        card(150, 100, 'three') +
        card(276, 30, 'four') +
        maskPart(200, 55, 90, '#c9d2e6'),
    ),
  score: () => picture(actor(2, 50, 30, 165, 'cheer') + actor(7, 230, 50, 140, 'dizzy')),
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['answer']!)();
}
