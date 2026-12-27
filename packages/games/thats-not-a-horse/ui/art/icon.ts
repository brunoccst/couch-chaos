/** A framed painting of an almost-horse, with a brush. */
import { line, painted, smooth } from '@couch-chaos/web/art/ink';
import { box, INK, place, splat, wrongHorse } from './props.ts';

export function iconSvg(): string {
  const tile = smooth(
    [
      [16, 24],
      [70, 13],
      [170, 14],
      [224, 24],
      [228, 120],
      [223, 216],
      [120, 228],
      [18, 218],
      [12, 120],
    ],
    true,
    5.2,
  );
  const brush = place(
    214,
    216,
    0.92,
    line('M0 8V-70', INK, 22) +
      line('M0 8V-70', '#7a4bc2', 12) +
      painted(box(-11, -92, 22, 22), '#c7ced6', '', 5) +
      painted('M-12 -92Q-20 -124 2 -146Q18 -120 12 -92Z', '#e5463b', '', 6),
    -22,
  );
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' +
    painted(tile, '#ffd23f', '', 8) +
    splat(48, 48, 22, '#2a6fdb', 2) +
    painted('M34 48L204 40L208 196L38 202Z', '#f2912b', '', 8) +
    painted('M54 66L186 60L189 178L57 183Z', '#d9f5ff', '', 6) +
    place(104, 138, 0.82, wrongHorse()) +
    brush +
    '</svg>'
  );
}
