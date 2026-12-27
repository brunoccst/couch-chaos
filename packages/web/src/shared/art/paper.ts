/** Helpers for shapes that look cut out with scissors. */
export type Point = [number, number];

/** A small repeatable wobble, so edges are crooked but never change between draws. */
export function wobble(seed: number): () => number {
  let state = seed * 2_654_435_761 + 1;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647 - 0.5;
  };
}

const round = (value: number): number => Math.round(value * 10) / 10;

/** A closed outline with points added along each side and nudged out of line. */
export function cut(points: Point[], seed: number, jitter = 2.5, step = 26): string {
  const random = wobble(seed);
  const out: Point[] = [];
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!;
    const parts = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / step));
    for (let part = 0; part < parts; part++) {
      out.push([
        x + ((nx - x) * part) / parts + random() * jitter * 2,
        y + ((ny - y) * part) / parts + random() * jitter * 2,
      ]);
    }
  });
  return `M${out.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
}

/** Points on an ellipse, for feeding into `cut`. */
export function ellipse(cx: number, cy: number, rx: number, ry: number, count = 28): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)];
  });
}
