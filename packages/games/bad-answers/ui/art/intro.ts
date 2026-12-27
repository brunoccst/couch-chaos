/** One picture for each step of the introduction. */
import { castSvg } from '@couch-chaos/web/art/cast';
import { cut, ellipse, type Point } from '@couch-chaos/web/art/paper';
import { ballotBoxSvg } from './stage.ts';

const shape = (points: Point[], fill: string, seed: number, jitter = 3): string =>
  `<path d="${cut(points, seed, jitter, 40)}" fill="${fill}"/>`;

const card = (x: number, y: number, seed: number, lines = 2): string =>
  shape(
    [
      [x, y],
      [x + 110, y - 4],
      [x + 114, y + 76],
      [x + 3, y + 80],
    ],
    '#fff6e5',
    seed,
  ) +
  Array.from(
    { length: lines },
    (_, i) =>
      `<rect class="type" x="${x + 18}" y="${y + 22 + i * 18}" width="${76 - i * 18}" height="8" rx="4" fill="#2a1e33"/>`,
  ).join('');

/** A cushion placed inside a bigger drawing. */
const cushion = (seat: number, x: number, y: number, size: number, mood: 'idle' | 'cheer') =>
  castSvg(seat, mood, `intro-${seat}-${mood}-${x}`, 'close').replace(
    '<svg ',
    `<svg overflow="visible" x="${x}" y="${y}" width="${size}" height="${size}" `,
  );

const picture = (content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200">${content}</svg>`;

const STEPS: Record<string, () => string> = {
  write: () =>
    picture(
      cushion(0, 30, 40, 140, 'idle') +
        card(210, 56, 61, 3) +
        shape(
          [
            [316, 120],
            [368, 54],
            [386, 68],
            [334, 134],
            [310, 142],
          ],
          '#f2b134',
          62,
          1,
        ),
    ),
  anonymous: () =>
    picture(
      [30, 145, 260]
        .map(
          (x, i) =>
            card(x, 60, 70 + i, 0) +
            `<text x="${x + 56}" y="120" text-anchor="middle" font-size="52" font-weight="700" fill="#c73f28">?</text>`,
        )
        .join(''),
    ),
  vote: () =>
    picture(
      cushion(1, 30, 50, 130, 'idle') +
        ballotBoxSvg().replace('<svg ', '<svg x="200" y="10" width="180" height="180" '),
    ),
  score: () =>
    picture(
      cushion(3, 130, 20, 150, 'cheer') +
        [
          [60, 60],
          [330, 50],
          [345, 135],
          [55, 145],
        ]
          .map(([x, y], i) =>
            shape(ellipse(x!, y!, 22, 22, 12), '#f2b134', 80 + i, 2).replace(
              '<path ',
              '<path class="pop" ',
            ),
          )
          .join(''),
    ),
};

export function introSvg(stepId: string): string {
  return (STEPS[stepId] ?? STEPS['write']!)();
}
