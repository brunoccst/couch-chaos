import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';

import { ballotBoxSvg, stageSvg } from '../packages/games/bad-answers/ui/art/stage.ts';
import { introSvg as caseIntro } from '../packages/games/suspiciously-true/ui/art/intro.ts';
import { stageSvg as caseStage } from '../packages/games/suspiciously-true/ui/art/stage.ts';
import { introSvg as sketchIntro } from '../packages/games/thats-not-a-horse/ui/art/intro.ts';
import { stageSvg as sketchStage } from '../packages/games/thats-not-a-horse/ui/art/stage.ts';
import {
  CAST_SIZE,
  CAST_VIEW_BOX,
  castSvg,
  EXPRESSIONS,
} from '../packages/web/src/shared/art/cast.ts';
import { lobbySvg } from '../packages/web/src/shared/art/lobby.ts';
import { MAX_PLAYERS } from '../packages/core/src/index.ts';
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
  const seats = Array.from({ length: CAST_SIZE }, (_, seat) => seat);

  it('tells the whole cast apart without colour', () => {
    expect(CAST_SIZE).toBe(MAX_PLAYERS);
    // The close frame, which is how small places show them.
    const drawings = seats.map((seat) => grey(castSvg(seat, 'idle', 'c', 'close')));
    for (const a of seats) {
      for (const b of seats.slice(a + 1)) {
        expect(difference(drawings[a]!, drawings[b]!), `${a} and ${b}`).toBeGreaterThan(7);
      }
    }
  }, 60_000);

  it('draws every expression of the cast differently', () => {
    for (const seat of seats) {
      const drawings = new Set(EXPRESSIONS.map((name) => grey(castSvg(seat, name)).join()));
      expect(drawings.size, `seat ${seat}`).toBe(EXPRESSIONS.length);
    }
  }, 60_000);

  it('keeps every pose of the cast inside its picture', () => {
    // Draws each one with a wider margin and looks for anything outside the usual frame.
    const [x, y, width, height] = CAST_VIEW_BOX.split(' ').map(Number) as number[];
    const margin = 60;
    const wider = `${x! - margin} ${y! - margin} ${width! + 2 * margin} ${height! + 2 * margin}`;
    for (const seat of seats) {
      for (const name of EXPRESSIONS) {
        const svg = castSvg(seat, name).replace(CAST_VIEW_BOX, wider);
        const image = new Resvg(svg, { fitTo: { mode: 'original' } }).render();
        // Read once: each read of `pixels` copies the whole picture.
        const { pixels } = image;
        let outside = 0;
        for (let row = 0; row < image.height; row++) {
          for (let column = 0; column < image.width; column++) {
            const inside =
              column >= margin &&
              column < margin + width! &&
              row >= margin &&
              row < margin + height!;
            if (!inside && pixels[(row * image.width + column) * 4 + 3]! > 0) outside++;
          }
        }
        expect(outside, `seat ${seat} ${name}`).toBe(0);
      }
    }
  }, 120_000);

  it('never hides an arm behind a body', () => {
    const count = (svg: string) => new Resvg(svg, { fitTo: { mode: 'original' } }).render().pixels;
    for (const seat of seats) {
      // A flattened character is meant to be under its own stuffing.
      for (const name of EXPRESSIONS.filter((expression) => expression !== 'flat')) {
        const svg = castSvg(seat, name);
        for (const side of ['left', 'right']) {
          const group = new RegExp(
            `<g class="arm ${side}">.*?(?=<g class="|</g><g class="extras|</g></svg>)`,
          );
          const arm = svg.match(group)![0];
          const full = count(svg);
          const without = count(svg.replace(arm, ''));
          const alone = count(svg.replace(/>.*<\/svg>$/s, `>${arm}</svg>`));
          let drawn = 0;
          let seen = 0;
          for (let at = 0; at < alone.length; at += 4) {
            if (alone[at + 3]! < 200) continue;
            drawn++;
            if ([0, 1, 2].some((c) => Math.abs(full[at + c]! - without[at + c]!) > 8)) seen++;
          }
          expect(seen / drawn, `seat ${seat} ${name} ${side}`).toBeGreaterThan(0.6);
        }
      }
    }
  }, 120_000);

  it('draws the scenes', () => {
    const pictures = [
      ...['lie', 'find', 'score', 'laugh'].map(caseIntro),
      ...['draw', 'title', 'find', 'score'].map(sketchIntro),
    ];
    for (const svg of [
      lobbySvg(),
      stageSvg(),
      ballotBoxSvg(),
      caseStage(),
      sketchStage(),
      ...pictures,
    ]) {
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
