/** Hands Off the Cake is played in a pastry shop. */
import { line, oval, painted } from '@couch-chaos/web/art/ink';
import { treatAt } from './treats.ts';

const box = (x: number, y: number, w: number, h: number): string =>
  `M${x} ${y}H${x + w}V${y + h}H${x}Z`;

const repeat = (count: number, make: (i: number) => string): string =>
  Array.from({ length: count }, (_, i) => make(i)).join('');

/** A shelf of cakes on one side of the shop. */
const shelf = (x: number, y: number, ids: [string, string]): string =>
  painted(box(x, y + 100, 210, 18), '#8c5a30') +
  treatAt(ids[0], x + 5, y, 105) +
  treatAt(ids[1], x + 108, y, 105);

/** A striped awning over the counter. */
const awning = (): string =>
  repeat(14, (i) =>
    painted(`M${i * 92 - 4} -20H${i * 92 + 88}V62q-46 56 -92 0Z`, i % 2 ? '#fff6e5' : '#d9528a'),
  );

export function stageSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="1280" height="800" fill="#f4a9c4"/>` +
    repeat(16, (i) => line(`M${i * 84 + 30} 0V650`, '#f7bcd2', 30)) +
    shelf(10, 150, ['cupcake', 'pudding']) +
    shelf(20, 340, ['pretzel', 'macaron']) +
    shelf(1055, 150, ['cherry-tart', 'meringue']) +
    shelf(1045, 340, ['donut', 'cookie']) +
    painted(box(-30, 650, 1340, 190), '#9fe0c4') +
    repeat(12, (i) => line(`M${i * 120 + 10} 668V800`, '#6fc3a3', 8)) +
    painted(box(-30, 626, 1340, 34), '#fff6e5') +
    // The handprint of whoever could not wait.
    oval(1180, 725, 30, 34, '#d9528a') +
    repeat(4, (i) => line(`M${1158 + i * 16} 702l${(i - 1.5) * 8} -34`, '#d9528a', 13)) +
    line('M1204 728l30 -12', '#d9528a', 15) +
    awning() +
    `</svg>`
  );
}
