import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { qrPath } from './qr.ts';

/** Draws the path into pixels, so that a QR reader can check it. */
function read(content: string): string | undefined {
  const { path, size } = qrPath(content);
  const scale = 4;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
  for (const [, column, row] of path.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
    for (let y = 0; y < scale; y += 1) {
      for (let x = 0; x < scale; x += 1) {
        const at = ((Number(row) * scale + y) * width + Number(column) * scale + x) * 4;
        pixels.set([0, 0, 0], at);
      }
    }
  }
  return jsQR(pixels, width, width)?.data;
}

describe('qrPath', () => {
  it('encodes the join address', () => {
    expect(read('http://192.168.178.123:8321/')).toBe('http://192.168.178.123:8321/');
  });
});
