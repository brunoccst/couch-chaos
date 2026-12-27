/** The courtroom: scenery, icon and introduction pictures. */
import { castSvg } from '@couch-chaos/web/art/cast';
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

const column = (x: number): string =>
  painted(`M${x} 140H${x + 110}V900H${x}Z`, '#f1e9da') +
  line(`M${x + 35} 170V870M${x + 75} 170V870`, '#c9bca4', 8) +
  painted(`M${x - 30} 90H${x + 140}V150H${x - 30}Z`, '#f1e9da') +
  painted(`M${x - 30} 890H${x + 140}V950H${x - 30}Z`, '#f1e9da');

const panel = (x: number): string => painted(`M${x} 520H${x + 250}V800H${x}Z`, '#7a5138', '', 5);

export const backdrop = (): string =>
  svg(
    '0 0 1920 1200',
    '<rect width="1920" height="1200" fill="#8a5d42"/>' +
      [330, 600, 1070, 1340].map(panel).join('') +
      column(90) +
      column(1720) +
      painted('M0 950H1920V1200H0Z', '#4a2f22') +
      // The bench.
      painted('M560 980H1360V1200H560Z', '#6b4430') +
      painted('M520 940H1400V990H520Z', '#8c6239') +
      line('M700 1040V1200M960 1040V1200M1220 1040V1200', INK, 7),
  );

const curl = (x: number, y: number, r: number): string =>
  oval(x, y, r, r, '#fbf6ee', 3) + oval(x, y, r / 3, r / 3, '#d9d0c0');

/** A gavel wearing a wig. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', '#6b4430', '', 4) +
      line('M52 54L82 86', INK, 15) +
      line('M52 54L82 86', '#d8b46a', 8) +
      painted('M16 40L44 18L68 46L40 68Z', '#8c6239', '', 3) +
      [
        [20, 34],
        [30, 22],
        [44, 17],
        [58, 24],
        [68, 36],
        [72, 50],
        [15, 48],
      ]
        .map(([x, y]) => curl(x!, y!, 9))
        .join('') +
      oval(36, 43, 4, 5, INK) +
      oval(50, 36, 4, 5, INK),
  );

const SEATS: Record<string, number> = { charge: 2, evidence: 5, argue: 0, vote: 7 };

export const introSvg = (stepId: string): string =>
  svg(
    '0 0 400 200',
    castSvg(SEATS[stepId] ?? 0, 'done', `court-${stepId}`, 'close').replace(
      '<svg ',
      '<svg overflow="visible" x="115" y="15" width="170" height="170" ',
    ),
  );
