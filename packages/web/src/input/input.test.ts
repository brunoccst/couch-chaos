import { describe, expect, it } from 'vitest';

import { createReader, type PadState } from './gamepad.ts';
import { nearest, type Box } from './spatial.ts';

const box = (left: number, top: number, width = 100, height = 40): Box => ({
  left,
  top,
  width,
  height,
});

describe('moving the focus', () => {
  const from = box(100, 100);

  it('takes the closest control in the pressed direction', () => {
    const others = [box(100, 200), box(100, 300), box(250, 100), box(100, 0)];
    expect(nearest(from, others, 'down')).toBe(0);
    expect(nearest(from, others, 'right')).toBe(2);
    expect(nearest(from, others, 'up')).toBe(3);
    expect(nearest(from, others, 'left')).toBeNull();
  });

  it('prefers what is straight ahead over what is off to the side', () => {
    expect(nearest(from, [box(400, 160), box(100, 260)], 'down')).toBe(1);
  });
});

const pad = (pressed: number[] = [], axes = [0, 0]): PadState => ({
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i) })),
  axes,
});

describe('controller', () => {
  it('counts a button once, and repeats only a held direction', () => {
    const read = createReader();
    expect(read([pad([0, 13])], 0)).toEqual(['choose', 'down']);
    expect(read([pad([0, 13])], 100)).toEqual([]);
    expect(read([pad([0, 13])], 500)).toEqual(['down']);
    expect(read([pad([0, 13])], 700)).toEqual(['down']);
    expect(read([pad()], 750)).toEqual([]);
    expect(read([pad([0])], 800)).toEqual(['choose']);
  });

  it('reads the stick, and ignores a slightly loose one', () => {
    const read = createReader();
    expect(read([pad([], [0.3, -0.2])], 0)).toEqual([]);
    expect(read([pad([], [-0.9, 0])], 10)).toEqual(['left']);
  });
});
