import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';

import { ballotBoxSvg, stageSvg } from '../packages/web/src/games/bad-answers/art/stage.ts';
import { cushionSvg, MOODS, SEATS } from '../packages/web/src/shared/art/cushion.ts';
import { lobbySvg } from '../packages/web/src/shared/art/lobby.ts';
import { COLOURS, TEXT_PAIRS } from '../packages/web/src/shared/theme.ts';

const SIZE = 64;

/** Grey levels of a drawing on a white background. */
function grey(svg: string): number[] {
  const image = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE }, background: '#fff' });
  const { pixels } = image.render();
  return Array.from({ length: pixels.length / 4 }, (_, i) => {
    const [r, g, b] = pixels.subarray(i * 4, i * 4 + 3);
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  });
}

const difference = (a: number[], b: number[]): number =>
  a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0) / a.length;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

// Rendering takes several seconds on a busy Windows runner.
describe('the look', { timeout: 30_000 }, () => {
  const seats = Array.from({ length: SEATS }, (_, seat) => seat);

  it('tells all eight cushions apart without colour', () => {
    const drawings = seats.map((seat) => grey(cushionSvg(seat)));
    for (const a of seats) {
      for (const b of seats.slice(a + 1)) {
        expect(difference(drawings[a]!, drawings[b]!), `${a} and ${b}`).toBeGreaterThan(20);
      }
    }
    // Rendering the pictures takes longer than the default limit on a slow Windows runner.
  }, 60_000);

  it('draws every mood differently', () => {
    for (const seat of seats) {
      const drawings = new Set(MOODS.map((mood) => grey(cushionSvg(seat, mood)).join()));
      expect(drawings.size, `seat ${seat}`).toBe(MOODS.length);
    }
  });

  it('draws the scenes', () => {
    for (const svg of [lobbySvg(), stageSvg(), ballotBoxSvg()]) {
      expect(new Set(grey(svg)).size).toBeGreaterThan(20);
    }
  });

  it('has readable text colours', () => {
    for (const [text, background] of TEXT_PAIRS) {
      const [low, high] = [luminance(COLOURS[text]), luminance(COLOURS[background])].sort(
        (a, b) => a - b,
      );
      expect((high! + 0.05) / (low! + 0.05), `${text} on ${background}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});
