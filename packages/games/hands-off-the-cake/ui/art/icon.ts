import { line, oval, painted } from '@couch-chaos/web/art/ink';

/** A cake with a handprint in its icing. */
export function iconSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" aria-hidden="true">` +
    painted('M16 48H104V100q-44 16 -88 0Z', '#d9528a', line('M18 80q42 12 84 0', '#fff6e5', 7)) +
    painted('M16 48C20 30 100 30 104 48C100 66 20 66 16 48Z', '#fff6e5') +
    oval(60, 50, 12, 9, '#7a2150') +
    [
      [45, 40],
      [55, 36],
      [66, 36],
      [76, 41],
    ]
      .map(([x, y]) => line(`M60 50L${x} ${y}`, '#7a2150', 6))
      .join('') +
    line('M62 52l18 2', '#7a2150', 6) +
    `</svg>`
  );
}
