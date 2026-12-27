/** That Wasn’t Me is played at a masked ball. */
import { line, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import type { Point } from '@couch-chaos/web/art/paper';
import { maskPart } from './mask.ts';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** A tall window onto the night. */
const window_ = (x: number): string =>
  painted(`M${x} 560V220q80 -110 160 0V560Z`, '#2c3f7a') +
  line(`M${x + 80} 150V560M${x} 300h160M${x} 430h160`, '#c9d2e6', 6) +
  oval(x + 40, 230, 4, 4, '#fff') +
  oval(x + 118, 350, 3, 3, '#fff') +
  oval(x + 46, 470, 3, 3, '#fff');

/** A drape tied back. `side` is -1 for left and 1 for right. */
function drape(side: -1 | 1): string {
  const x = (distance: number) => (side < 0 ? distance : 1280 - distance);
  const edge: Point[] = [
    [x(-30), -30],
    [x(130), -30],
    [x(110), 200],
    [x(50), 420],
    [x(110), 640],
    [x(-30), 660],
  ];
  return painted(smooth(edge, true, 9), '#3b4f9a') + oval(x(48), 420, 15, 15, '#e6eaf4', 5);
}

const chandelier = (): string =>
  line('M640 -10V70', '#c9d2e6', 8) +
  line('M540 80q100 70 200 0M575 60q65 55 130 0', '#c9d2e6', 9) +
  [540, 575, 640, 705, 740]
    .map((cx) => painted(box(cx - 7, 58, 14, 26), '#eef1f8') + oval(cx, 46, 7, 13, '#ffc857', 3))
    .join('');

export function stageSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="1280" height="800" fill="#1d2a5e"/>` +
    repeat(9, (i) => line(`M${i * 160} 0V640`, '#243470', 40)) +
    window_(170) +
    window_(950) +
    painted(box(-30, 630, 1340, 200), '#c9d2e6') +
    repeat(24, (i) =>
      i % 2
        ? ''
        : `<path d="M${i * 60 - 40} 640h60l-10 80h-60Z M${i * 60 - 50} 720h60l-10 80h-60Z" fill="#8b99c4"/>`,
    ) +
    drape(-1) +
    drape(1) +
    chandelier() +
    maskPart(150, 720, 90, '#d9dff0') +
    `</svg>`
  );
}
