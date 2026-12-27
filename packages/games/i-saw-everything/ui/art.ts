/** The carnival street: scenery, icon and introduction pictures. */
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';
import { walkerSvg } from './art/walkers.ts';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

const HOUSES = ['#e8622c', '#1f9a9a', '#ff5fa2', '#ffd21f', '#4b3fa8', '#3fa84a', '#e8622c'];

const house = (colour: string, i: number): string => {
  const x = i * 280 - 20;
  const top = 470 - (i % 3) * 70;
  return (
    painted(`M${x} 900V${top}L${x + 140} ${top - 90}L${x + 280} ${top}V900Z`, colour) +
    [0, 1]
      .map((w) => painted(`M${x + 45 + w * 120} ${top + 60}h70v100h-70Z`, '#fff6e5', '', 5))
      .join('')
  );
};

/** A string of little flags, sagging between two points. */
const bunting = (y: number): string =>
  line(`M0 ${y}Q960 ${y + 150} 1920 ${y}`, INK, 5) +
  Array.from({ length: 15 }, (_, i) => {
    const t = (i + 0.5) / 15;
    const x = t * 1920;
    const at = y + 300 * t * (1 - t);
    return painted(`M${x - 34} ${at}h68l-34 70Z`, HOUSES[i % 5]!, '', 4);
  }).join('');

export const backdrop = (): string =>
  svg(
    '0 0 1920 1200',
    '<rect width="1920" height="1200" fill="#ffd97a"/>' +
      HOUSES.map(house).join('') +
      painted('M0 900H1920V1200H0Z', '#8d7f99') +
      line('M60 1060H260M460 1060H660M860 1060H1060M1260 1060H1460M1660 1060H1860', '#fff6e5', 16) +
      bunting(30),
  );

/** A pair of binoculars with eyes. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', '#ffd21f', '', 4) +
      painted('M42 38H58V56H42Z', '#1f9a9a', '', 3) +
      oval(29, 56, 22, 24, '#1f9a9a', 5) +
      oval(71, 56, 22, 24, '#1f9a9a', 5) +
      oval(29, 54, 13, 15, '#fff', 3) +
      oval(71, 54, 13, 15, '#fff', 3) +
      oval(33, 57, 6, 7, INK) +
      oval(75, 57, 6, 7, INK),
  );

const STEPS: Record<string, [string, string, string]> = {
  watch: ['goose', 'tophat', 'balloon'],
  witness: ['fox', 'crown', 'lantern'],
  answer: ['frog', 'party', 'fish'],
  score: ['bear', 'chef', 'cake'],
};

export function introSvg(stepId: string): string {
  const walker = walkerSvg(...(STEPS[stepId] ?? STEPS['watch']!)).replace(
    'width="300" height="420"',
    'x="130" y="0" width="140" height="196"',
  );
  return svg('0 0 400 200', walker);
}
