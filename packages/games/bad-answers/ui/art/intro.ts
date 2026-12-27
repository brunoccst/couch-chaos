/** One picture for each step of the introduction. */
import { castSvg, type Expression } from '@couch-chaos/web/art/cast';
import { inked, smooth } from '@couch-chaos/web/art/ink';
import { ellipse } from '@couch-chaos/web/art/paper';
import { ballotBoxSvg } from './stage.ts';

const inkedShape = (id: string, d: string, fill: string): string =>
  inked(`intro-${id}`, d, fill, '', { width: 5 });

/** An answer card, with lines of writing on it. */
const card = (x: number, y: number, id: string, lines = 2): string =>
  inkedShape(
    id,
    `M${x} ${y}L${x + 110} ${y - 4}L${x + 114} ${y + 76}L${x + 3} ${y + 80}Z`,
    '#fff6e5',
  ) +
  Array.from(
    { length: lines },
    (_, i) =>
      `<rect class="type" x="${x + 18}" y="${y + 22 + i * 18}" width="${76 - i * 18}" height="8" rx="4" fill="#21162b"/>`,
  ).join('');

/** A character placed inside a bigger drawing. */
const actor = (seat: number, x: number, y: number, size: number, mood: Expression) =>
  castSvg(seat, mood, `intro-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  // One scribbles, pleased with itself.
  write: () =>
    picture(
      actor(0, 20, 25, 165, 'done') +
        card(215, 56, 'write', 3) +
        inkedShape('pencil', 'M320 122L370 56L389 70L338 136L312 146Z', '#ffc857'),
    ),
  // The cards stay secret, and two neighbours try to guess.
  anonymous: () =>
    picture(
      actor(2, 0, 80, 115, 'idle') +
        actor(6, 290, 80, 115, 'shocked') +
        [95, 195]
          .map(
            (x, i) =>
              card(x, 50 + i * 22, `secret${i}`, 0) +
              `<text class="pop" x="${x + 56}" y="${110 + i * 22}" text-anchor="middle" font-size="52" font-weight="700" fill="#d8452c">?</text>`,
          )
          .join(''),
    ),
  vote: () =>
    picture(
      actor(1, 25, 35, 160, 'idle') +
        ballotBoxSvg('intro-box').replace('<svg ', '<svg x="200" y="10" width="180" height="180" '),
    ),
  // One jumps for joy while another takes it badly.
  score: () =>
    picture(
      actor(3, 110, 35, 165, 'cheer') +
        actor(4, 270, 80, 115, 'sad') +
        [
          [50, 60],
          [330, 40],
          [80, 150],
        ]
          .map(
            ([x, y], i) =>
              `<g class="pop">${inkedShape(`coin${i}`, smooth(ellipse(x!, y!, 22, 22, 12)), '#ffc857')}</g>`,
          )
          .join(''),
    ),
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['write']!)();
}
