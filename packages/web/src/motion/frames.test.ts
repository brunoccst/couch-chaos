import { describe, expect, it } from 'vitest';

import { isSlow, SAMPLE_FRAMES } from './frames.ts';

const frames = (ms: number) => Array<number>(SAMPLE_FRAMES).fill(ms);

describe('slow devices', () => {
  it('keeps full effects at 60 and 30 frames a second', () => {
    expect(isSlow(frames(16.7))).toBe(false);
    expect(isSlow(frames(33.4))).toBe(false);
  });

  it('simplifies when most frames are late', () => {
    expect(isSlow(frames(60))).toBe(true);
  });

  it('ignores one stall and a sleeping tab', () => {
    expect(isSlow([...frames(16), 300])).toBe(false);
    expect(isSlow(frames(1000))).toBe(false);
  });
});
