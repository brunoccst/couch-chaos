import { describe, expect, it } from 'vitest';
import { dealIdeas } from './ideas.ts';

const pool = Array.from({ length: 12 }, (_, i) => `idea ${i}`);
const players = (count: number) => Array.from({ length: count }, (_, i) => `p${i}`);
const random = () => 0.42;

describe('dealing ideas', () => {
  it.each([
    [3, 3],
    [4, 3],
    [5, 2],
    [6, 2],
    [7, 1],
    [8, 1],
  ])('gives %i players %i ideas each, never the same twice', (count, each) => {
    const hands = dealIdeas(pool, players(count), [], random);
    const dealt = Object.values(hands).flat();
    expect(Object.values(hands).map((hand) => hand.length)).toEqual(Array(count).fill(each));
    expect(new Set(dealt).size).toBe(dealt.length);
  });

  it('serves every bot one first', () => {
    const hands = dealIdeas(pool, players(2), ['b1', 'b2', 'b3'], random);
    expect(['b1', 'b2', 'b3'].map((bot) => hands[bot]!.length)).toEqual([1, 1, 1]);
    expect(new Set(Object.values(hands).flat()).size).toBe(9);
  });

  it('copes with a short list and with nobody', () => {
    expect(dealIdeas(['a'], players(3), [], random)).toEqual({ p0: [], p1: [], p2: [] });
    expect(dealIdeas(pool, [], [], random)).toEqual({});
  });
});
