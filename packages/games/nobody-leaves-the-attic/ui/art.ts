/** The moonlit attic: scenery, icon and introduction pictures. */
import { castSvg } from '@couch-chaos/web/art/cast';
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

/** A quarter of a cobweb in a corner; `side` is 1 for the left one. */
const web = (x: number, side: 1 | -1): string => {
  const spoke = (i: number, r: number) =>
    `${x + side * r * Math.cos(i * 0.39)} ${r * Math.sin(i * 0.39)}`;
  const spokes = [0, 1, 2, 3, 4].map((i) => `M${x} 0L${spoke(i, 300)}`);
  const threads = [90, 160, 230].map(
    (r) =>
      `M${spoke(0, r)}` +
      [1, 2, 3, 4].map((i) => `Q${spoke(i - 0.5, r * 0.82)} ${spoke(i, r)}`).join(''),
  );
  return line([...spokes, ...threads].join(''), '#8d80b5', 3);
};

export const backdrop = (): string =>
  svg(
    '0 0 1920 1200',
    '<rect width="1920" height="1200" fill="#3a2b63"/>' +
      // The roof, and the moon through its round window.
      painted('M0 0H1920V190L960 40L0 190Z', '#2a1f45') +
      oval(1620, 330, 150, 150, '#d9f7a1', 9) +
      oval(1570, 290, 26, 22, '#b9dc85') +
      oval(1660, 380, 36, 30, '#b9dc85') +
      line('M1620 180V480M1470 330H1770', INK, 14) +
      painted('M0 990H1920V1200H0Z', '#4b3a2c') +
      line('M0 1070H1920M300 990V1070M820 1070V1200M1340 990V1070', INK, 6) +
      // A trunk and a candle.
      painted('M80 1010V860Q190 780 300 860V1010Z', '#7a5230') +
      line('M80 880H300M190 820V1010', INK, 8) +
      painted('M1700 1000V880H1750V1000Z', '#efe6c8') +
      painted('M1725 800Q1765 850 1725 875Q1690 850 1725 800Z', '#ffb02e', '', 5) +
      web(0, 1) +
      web(1920, -1),
  );

/** A trapdoor with eyes. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', '#3a2b63', '', 4) +
      painted('M14 62L30 40H86L74 62Z', '#14101f', '', 3) +
      oval(45, 52, 7, 8, '#d9f7a1') +
      oval(65, 52, 7, 8, '#d9f7a1') +
      oval(46, 54, 3, 4, INK) +
      oval(66, 54, 3, 4, INK) +
      painted('M14 62H74L82 84H22Z', '#8c6239', line('M36 62L44 84M56 62L63 84', INK, 2), 3),
  );

const SEATS: Record<string, number> = { write: 1, catch: 3, ghost: 6, end: 4 };

export const introSvg = (stepId: string): string =>
  svg(
    '0 0 400 200',
    castSvg(SEATS[stepId] ?? 0, 'done', `attic-${stepId}`, 'close').replace(
      '<svg ',
      '<svg overflow="visible" x="115" y="15" width="170" height="170" ',
    ),
  );
