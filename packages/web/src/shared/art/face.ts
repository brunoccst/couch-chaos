/** Eyes, brows and mouths for every mood. Positions are around the middle of a face. */
import { brush, INK, line, oval } from './ink.ts';

export type Expression =
  'idle' | 'done' | 'cheer' | 'sad' | 'asleep' | 'shocked' | 'dizzy' | 'flat';

interface Eye {
  /** Where the pupil looks, as a share of the eye's size. */
  look?: [number, number];
  /** How far the lid is closed, from 0 to 1, and how much it slants. */
  lid?: number;
  slant?: number;
  pupil?: number;
}

function eye(
  id: string,
  x: number,
  y: number,
  rx: number,
  ry: number,
  lidColour: string,
  { look = [0, 0], lid = 0, slant = 0, pupil = 0.36 }: Eye,
): string {
  const [lx, ly] = look;
  const edge = y - ry + 2 * ry * lid;
  const size = rx * pupil;
  return (
    `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/></clipPath>` +
    oval(x, y, rx, ry, '#fff') +
    `<g clip-path="url(#${id})">` +
    oval(x + lx * rx, y + ly * ry, size, size * 1.45, INK) +
    oval(x + lx * rx + rx * 0.1, y + ly * ry - rx * 0.2, rx * 0.11, rx * 0.14, '#fff') +
    (lid
      ? `<path d="M${x - rx - 9} ${y - ry - 20}H${x + rx + 9}V${edge + slant}L${x - rx - 9} ${edge - slant}Z" fill="${lidColour}" stroke="${INK}" stroke-width="4"/>`
      : '') +
    '</g>' +
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${INK}" stroke-width="4.5"/>`
  );
}

/** The pair of eyes with the brows above them. */
export function eyes(id: string, expression: Expression, skin: string): string {
  const pair = (left: Eye, right: Eye): string =>
    eye(`${id}l`, -18, -22, 18, 26, skin, left) + eye(`${id}r`, 17, -19, 16, 23, skin, right);

  switch (expression) {
    case 'idle':
      return (
        pair({ look: [0.35, 0.05] }, { look: [0.3, 0.05] }) +
        brush(
          [
            [-42, -50],
            [-24, -62],
            [-5, -54],
          ],
          8,
        ) +
        brush(
          [
            [6, -55],
            [22, -66],
            [40, -50],
          ],
          8,
        )
      );
    case 'done':
      return (
        pair(
          { look: [0.45, 0.2], lid: 0.5, slant: 1 },
          { look: [0.45, 0.2], lid: 0.46, slant: -1 },
        ) +
        brush(
          [
            [-40, -42],
            [-22, -46],
            [-4, -40],
          ],
          9,
        ) +
        brush(
          [
            [4, -56],
            [24, -74],
            [42, -58],
          ],
          9,
        )
      );
    case 'cheer':
      return (
        brush(
          [
            [-40, -12],
            [-32, -38],
            [-18, -42],
            [-4, -12],
          ],
          9,
        ) +
        brush(
          [
            [4, -12],
            [14, -40],
            [28, -36],
            [36, -10],
          ],
          9,
        ) +
        brush(
          [
            [-44, -54],
            [-26, -68],
            [-8, -60],
          ],
          8,
        ) +
        brush(
          [
            [8, -60],
            [26, -68],
            [44, -52],
          ],
          8,
        )
      );
    case 'sad':
      return (
        pair(
          { look: [-0.1, 0.35], lid: 0.36, slant: -8 },
          { look: [-0.1, 0.35], lid: 0.36, slant: 8 },
        ) +
        brush(
          [
            [-46, -40],
            [-28, -54],
            [-10, -66],
          ],
          8,
        ) +
        brush(
          [
            [8, -64],
            [24, -54],
            [42, -38],
          ],
          8,
        )
      );
    case 'asleep':
      return (
        pair({ lid: 0.86, slant: 3 }, { lid: 0.86, slant: -3 }) +
        brush(
          [
            [-44, -46],
            [-26, -52],
            [-8, -46],
          ],
          7,
        ) +
        brush(
          [
            [6, -46],
            [22, -51],
            [38, -44],
          ],
          7,
        )
      );
    case 'shocked':
      return (
        eye(`${id}l`, -21, -54, 21, 52, skin, { pupil: 0.2, look: [0, 0.1] }) +
        eye(`${id}r`, 21, -60, 21, 58, skin, { pupil: 0.2, look: [0, 0.1] }) +
        brush(
          [
            [-46, -122],
            [-28, -138],
            [-6, -126],
          ],
          9,
        ) +
        brush(
          [
            [6, -132],
            [28, -146],
            [48, -126],
          ],
          9,
        )
      );
    case 'dizzy':
      return (
        [-19, 18]
          .map(
            (x, i) =>
              `<ellipse cx="${x}" cy="-20" rx="${18 - i * 2}" ry="${25 - i * 3}" fill="#fff" stroke="${INK}" stroke-width="4.5"/>` +
              line(`M${x} -20q5 -4 6 3q-2 9 -11 5q-9 -7 -2 -17q10 -9 19 1`, INK, 3.6),
          )
          .join('') +
        brush(
          [
            [-42, -42],
            [-26, -58],
            [-8, -56],
          ],
          8,
        ) +
        brush(
          [
            [6, -48],
            [24, -52],
            [40, -62],
          ],
          8,
        )
      );
    case 'flat':
      return (
        eye(`${id}l`, -32, -14, 24, 15, skin, { pupil: 0.22 }) +
        eye(`${id}r`, 30, -14, 24, 15, skin, { pupil: 0.22 })
      );
  }
}

const TONGUE = '#ef6a6a';
const CREASE = '#c43f4f';

function open(id: string, d: string, inside: string): string {
  return (
    `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="#5a1026"/>` +
    `<g clip-path="url(#${id})">${inside}</g>` +
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`
  );
}

const teeth = (d: string): string => `<path d="${d}" fill="#fff"/>`;

export function mouth(id: string, expression: Expression): string {
  switch (expression) {
    case 'idle':
      return (
        open(
          id,
          'M-30 13Q4 26 40 4Q36 40 6 42Q-22 40 -30 13Z',
          oval(8, 44, 20, 12, TONGUE) + teeth('M-34 6L44 -2L40 14Q4 30 -32 20Z'),
        ) +
        brush(
          [
            [-38, 12],
            [-31, 12],
            [-27, 6],
          ],
          5,
        ) +
        brush(
          [
            [36, -1],
            [42, 3],
            [46, 1],
          ],
          5,
        )
      );
    case 'done':
      return (
        brush(
          [
            [-22, 20],
            [2, 28],
            [24, 20],
            [40, 2],
          ],
          7,
        ) +
        brush(
          [
            [34, -4],
            [41, 0],
            [47, 8],
          ],
          5,
        )
      );
    case 'cheer':
      return (
        open(
          id,
          'M-42 6Q0 20 46 2Q46 62 4 66Q-40 62 -42 6Z',
          oval(4, 62, 28, 20, TONGUE) +
            line('M4 50v14', CREASE, 3) +
            teeth('M-46 -4H50V13Q4 30 -44 18Z'),
        ) +
        brush(
          [
            [-50, 8],
            [-42, 4],
            [-37, -4],
          ],
          6,
        ) +
        brush(
          [
            [40, -6],
            [46, 1],
            [54, 4],
          ],
          6,
        )
      );
    case 'sad':
      return (
        brush(
          [
            [-28, 38],
            [-16, 22],
            [0, 20],
            [16, 24],
            [30, 42],
          ],
          8,
        ) +
        brush(
          [
            [-10, 46],
            [2, 42],
            [14, 47],
          ],
          5,
        )
      );
    case 'asleep':
      return open(id, 'M-12 20Q6 10 24 20Q26 40 6 41Q-12 40 -12 20Z', oval(8, 42, 13, 9, TONGUE));
    case 'shocked':
      return open(
        id,
        'M-24 14Q0 -2 26 12Q36 70 2 76Q-34 70 -24 14Z',
        oval(2, 72, 18, 24, TONGUE) +
          line('M2 56v16', CREASE, 3) +
          teeth('M-30 0H34V18Q2 8 -28 21Z'),
      );
    case 'dizzy':
      return (
        brush(
          [
            [-30, 26],
            [-18, 16],
            [-6, 30],
            [8, 18],
            [20, 32],
            [34, 20],
          ],
          7,
        ) +
        `<path d="M6 25q14 4 13 18q-9 9 -16 -1z" fill="${TONGUE}" stroke="${INK}" stroke-width="4"/>`
      );
    case 'flat':
      return brush(
        [
          [-40, 14],
          [-14, 8],
          [14, 16],
          [42, 9],
        ],
        6,
      );
  }
}
