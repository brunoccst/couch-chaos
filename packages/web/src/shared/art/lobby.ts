/** The lobby backdrop: an evening living room with the big couch. */
import { cut, ellipse, type Point } from './paper.ts';

const box = (x: number, y: number, w: number, h: number): Point[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

const shape = (points: Point[], fill: string, seed: number, jitter = 3): string =>
  `<path d="${cut(points, seed, jitter, 60)}" fill="${fill}"/>`;

export function lobbySvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect width="1280" height="800" fill="#2f2545"/>` +
    // Window with a paper moon.
    shape(box(930, 90, 240, 230), '#fff6e5', 1) +
    shape(box(945, 105, 210, 200), '#1d1733', 2) +
    shape(ellipse(1085, 165, 34, 34), '#f2b134', 3) +
    shape(box(1046, 105, 8, 200), '#fff6e5', 4, 1) +
    // Floor lamp.
    shape(box(128, 260, 10, 390), '#8c6239', 5, 1) +
    shape(
      [
        [85, 180],
        [182, 180],
        [212, 275],
        [55, 275],
      ],
      '#f2b134',
      6,
    ) +
    // Floor and rug.
    shape(box(-20, 640, 1320, 180), '#8c6239', 7) +
    shape(ellipse(640, 725, 470, 62), '#1f7a78', 8) +
    // Couch.
    shape(box(250, 380, 780, 200), '#8e2f3c', 9, 4) +
    shape(box(230, 540, 820, 120), '#a83b49', 10, 4) +
    shape(box(180, 460, 100, 215), '#6c1f2d', 11) +
    shape(box(1000, 460, 100, 215), '#6c1f2d', 12) +
    shape(box(245, 665, 36, 40), '#2a1e33', 13, 1) +
    shape(box(1000, 665, 36, 40), '#2a1e33', 14, 1) +
    `</svg>`
  );
}
