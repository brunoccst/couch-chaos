/**
 * A drawing is one string that only ever grows: each line starts with its width, then holds four
 * characters a point. There is no eraser and no undo, so a phone only has to send what is new.
 */
export const THIN = '.';
export const THICK = '!';
export type Tip = typeof THIN | typeof THICK;

/** Points run from 0 to this, in both directions, on the square pad. */
export const SIZE = 4095;
/** About 24 KB, which is about 6000 points. */
export const MAX_DRAWING_LENGTH = 24_000;
/** The longest piece sent at once. A message to the host holds 4096 characters in all. */
export const MAX_PART_LENGTH = 3000;

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

export function isDrawingText(text: string): boolean {
  return /^[A-Za-z0-9_.!-]*$/.test(text);
}

function two(value: number): string {
  const whole = Math.min(SIZE, Math.max(0, Math.round(value)));
  return DIGITS[whole >> 6]! + DIGITS[whole & 63]!;
}

export function encodePoint(x: number, y: number): string {
  return two(x) + two(y);
}

export interface Line {
  tip: Tip;
  points: [number, number][];
}

/** Half a point at the end, from a part that has not all arrived, is left out. */
export function decodeDrawing(drawing: string): Line[] {
  const lines: Line[] = [];
  const value = (i: number) => DIGITS.indexOf(drawing[i]!) * 64 + DIGITS.indexOf(drawing[i + 1]!);
  let i = 0;
  while (i < drawing.length) {
    const mark = drawing[i]!;
    if (mark === THIN || mark === THICK) {
      lines.push({ tip: mark, points: [] });
      i += 1;
      continue;
    }
    const end = drawing.slice(i, i + 4);
    if (end.length < 4 || end.includes(THIN) || end.includes(THICK)) {
      i += 1;
      continue;
    }
    lines.at(-1)?.points.push([value(i), value(i + 2)]);
    i += 4;
  }
  return lines.filter((line) => line.points.length > 0);
}
