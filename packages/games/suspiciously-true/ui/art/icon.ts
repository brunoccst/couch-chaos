/** A doubtful eye behind a magnifying glass, wearing a hat. */
import { oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { blob, hat, INK, lens, place } from './props.ts';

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
  const eye =
    oval(104, 136, 40, 31, '#fff', 5) +
    painted(blob(112, 138, 18, 19), '#c9581c', '', 4) +
    oval(114, 138, 9, 10, INK) +
    oval(119, 131, 4, 4, '#fff') +
    `<path d="M62 122Q104 90 146 120L146 106Q104 76 62 102Z" fill="#8bbfa8" stroke="${INK}" stroke-width="5"/>`;
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' +
    painted(tile, '#17423c', '', 8) +
    '<path d="M120 20L44 220H196Z" fill="#ffe28a" opacity=".22"/>' +
    lens(104, 132, 56, eye) +
    place(104, 64, 0.92, hat('#c99a5f', '#8f1626'), -7) +
    '</svg>'
  );
}
