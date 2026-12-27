/** One picture for each step of the introduction. */
import { castSvg, type Expression } from '@couch-chaos/web/art/cast';
import { line } from '@couch-chaos/web/art/ink';
import { treatAt } from './treats.ts';

/** A character placed inside a bigger drawing. */
const actor = (seat: number, x: number, y: number, size: number, mood: Expression) =>
  castSvg(seat, mood, `cake-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  crave: () => picture(actor(1, 40, 25, 165, 'shocked') + treatAt('cupcake', 220, 40, 140)),
  announce: () =>
    picture(
      actor(2, 20, 30, 160, 'done') +
        actor(5, 220, 30, 160, 'cheer') +
        treatAt('donut', 160, 100, 90),
    ),
  grab: () =>
    picture(
      treatAt('cherry-tart', 140, 55, 130) +
        actor(0, -5, 35, 155, 'cheer') +
        actor(6, 260, 35, 155, 'shocked') +
        line('M122 110l34 6M286 108l-34 8', '#fff6e5', 6),
    ),
  score: () =>
    picture(
      actor(3, 40, 30, 165, 'cheer') +
        treatAt('chocolate-cake', 200, 80, 110) +
        actor(7, 290, 70, 115, 'sad'),
    ),
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['crave']!)();
}
