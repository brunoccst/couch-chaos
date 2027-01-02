/** The dragon's cave: the dragon, scenery, icon and introduction pictures. */
import { INK, line, oval, painted } from '@couch-chaos/web/art/ink';

const svg = (box: string, content: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${content}</svg>`;

const GOLD = '#ffc93c';
const GOLD_DARK = '#d99a1c';
const SCALE = '#4f9d69';
const SCALE_DARK = '#3b7d52';
const BELLY = '#f2d479';
const CREAM = '#fff3cf';

/** A heap of coins: rows that get narrower, set by hand so that it is always the same. */
function hoard(x: number, y: number, width: number, rows: number): string {
  let out = painted(
    `M${x - width / 2} ${y}Q${x} ${y - rows * 38} ${x + width / 2} ${y}Z`,
    GOLD_DARK,
    '',
    5,
  );
  for (let row = 0; row < rows; row += 1) {
    const span = width * (1 - (row + 1) / (rows + 1));
    const coins = Math.max(2, Math.round(span / 46));
    for (let i = 0; i < coins; i += 1) {
      const at = x - span / 2 + (span * i) / (coins - 1 || 1);
      out += oval(at + ((row * 13 + i * 7) % 11) - 5, y - 10 - row * 18, 22, 10, GOLD, 3);
    }
  }
  return out;
}

export type Mood = 'asleep' | 'snort' | 'awake';

/** The dragon curled on its hoard, head to the right. */
export function dragon(mood: Mood): string {
  const eye =
    mood === 'awake'
      ? oval(590, 172, 30, 26, '#ffe14d', 5) +
        oval(594, 172, 8, 22, INK) +
        oval(586, 164, 5, 5, '#fff') +
        line('M548 132Q590 112 634 136', INK, 9)
      : line('M564 170Q590 190 616 170', INK, 8) +
        line('M572 184l-6 12M590 190v13M608 184l6 12', INK, 4) +
        (mood === 'snort' ? line('M556 146Q590 134 624 150', INK, 7) : '');
  const smoke =
    mood === 'snort'
      ? [
          [724, 196, 26],
          [760, 166, 34],
          [792, 128, 24],
        ]
          .map(([x, y, r]) => oval(x!, y!, r!, r! * 0.8, '#d9d3e0', 4))
          .join('')
      : '';
  const sleep = mood === 'asleep' ? line('M652 84h30l-30 30h30M700 44h22l-22 22h22', CREAM, 7) : '';
  return svg(
    '0 0 820 420',
    hoard(400, 410, 760, 5) +
      // Tail, body and folded wing.
      painted('M140 330Q30 340 46 268Q62 232 86 262Q72 296 150 288Z', SCALE_DARK, '', 6) +
      painted('M120 340Q130 170 330 160Q520 166 540 340Z', SCALE, '', 7) +
      painted('M190 340Q230 262 350 262Q450 266 478 340Z', BELLY, '', 5) +
      painted(
        'M200 226Q240 70 420 96Q380 124 398 158Q346 146 340 190Q288 166 262 220Z',
        SCALE_DARK,
        '',
        6,
      ) +
      line('M420 96L300 200M398 158L290 212M340 190L270 222', INK, 4) +
      painted('M246 172l18 -34l22 30ZM196 210l10 -38l28 28Z', BELLY, '', 5) +
      // Neck and head resting on the gold.
      painted(
        'M430 310Q420 190 520 146Q560 96 636 112Q728 136 744 214Q760 276 690 292Q590 316 520 300Q500 340 430 340Z',
        SCALE,
        '',
        7,
      ) +
      painted('M530 132L508 62L570 112ZM606 108L622 40L656 120Z', BELLY, '', 5) +
      oval(712, 218, 7, 10, INK) +
      line('M640 262Q700 272 742 244', INK, 6) +
      painted('M676 268l10 18l10 -20Z', CREAM, '', 3) +
      eye +
      // Paws over the coins.
      painted('M440 372q0 -36 44 -34q44 2 40 36zM300 372q0 -36 44 -34q44 2 40 36z', SCALE, '', 6) +
      line('M466 356v14M494 358v12M326 356v14M354 358v12', INK, 4) +
      smoke +
      sleep,
  );
}

/** A sack of gold, tied at the neck. */
export const sack = (): string =>
  svg(
    '0 0 100 110',
    painted('M34 30Q4 58 10 86Q16 104 50 104Q84 104 90 86Q96 58 66 30Z', '#a8774a', '', 5) +
      painted('M34 30L26 8Q50 22 74 8L66 30Z', '#a8774a', '', 5) +
      line('M32 31h36', INK, 7) +
      oval(50, 70, 17, 17, GOLD, 4) +
      line('M50 60v20M44 66q6-8 12 0M44 76q6 6 12 0', INK, 3),
  );

const stalactite = (x: number, w: number, h: number): string =>
  painted(`M${x} -10h${w}l-${w / 2} ${h}Z`, '#3a3344', '', 6);

export const backdrop = (): string =>
  svg(
    '0 0 1920 1200',
    '<rect width="1920" height="1200" fill="#2b2533"/>' +
      painted('M0 0H520Q300 320 220 640Q120 860 0 900Z', '#1f1b24') +
      painted('M1920 0H1420Q1620 300 1700 640Q1800 860 1920 900Z', '#1f1b24') +
      [
        [90, 150, 330],
        [330, 90, 190],
        [520, 120, 120],
        [850, 70, 90],
        [1300, 110, 150],
        [1560, 130, 280],
        [1760, 90, 200],
      ]
        .map(([x, w, h]) => stalactite(x!, w!, h!))
        .join('') +
      painted('M0 960Q480 900 960 950T1920 940V1200H0Z', '#1f1b24') +
      hoard(160, 1140, 520, 7) +
      hoard(1760, 1140, 520, 7) +
      hoard(960, 1210, 760, 4) +
      [
        [430, 1120],
        [560, 1160],
        [1330, 1130],
        [1450, 1170],
      ]
        .map(([x, y]) => oval(x!, y!, 30, 13, GOLD, 5))
        .join(''),
  );

/** One sleeping eye over a coin. */
export const icon = (): string =>
  svg(
    '0 0 100 100',
    painted('M4 4H96V96H4Z', '#2b2631', '', 4) +
      painted('M14 62Q16 20 52 20Q88 22 88 58Q72 70 50 70Q30 70 14 62Z', SCALE, '', 4) +
      painted('M26 30L18 12L40 24ZM64 22L80 8L76 30Z', BELLY, '', 3) +
      line('M36 46Q50 58 66 46', INK, 5) +
      line('M42 54l-4 7M51 57v8M61 54l4 7', INK, 3) +
      oval(30, 80, 18, 9, GOLD, 3) +
      oval(58, 84, 18, 9, GOLD_DARK, 3) +
      oval(76, 76, 16, 8, GOLD, 3),
  );

const STEPS: Record<string, number> = { grab: 0, 'let-go': 1, eye: 2, dragon: 3 };

export function introSvg(stepId: string): string {
  const step = STEPS[stepId] ?? 0;
  const inner = (x: number, y: number, w: number, picture: string) =>
    picture.replace('<svg ', `<svg x="${x}" y="${y}" width="${w}" `);
  const phone = (x: number) =>
    painted(`M${x} 14h100v172h-100Z`, '#3a3344', '', 5) +
    painted(`M${x + 10} 30h80v126h-80Z`, CREAM, '', 3);
  const finger = (x: number, y: number) =>
    painted(`M${x} ${y}q0 -18 16 -18t16 18v52h-32Z`, '#f3c7a0', '', 4);
  const pictures = [
    phone(150) + oval(200, 100, 34, 34, GOLD, 4) + finger(184, 112),
    phone(150) +
      finger(184, 62) +
      line('M200 150v-34M186 130l14 -14l14 14', INK, 6) +
      inner(262, 70, 70, sack()),
    inner(40, 6, 320, dragon('awake')),
    inner(20, 20, 250, dragon('asleep')) + inner(288, 60, 90, sack()),
  ];
  return svg('0 0 400 200', pictures[step]!);
}
