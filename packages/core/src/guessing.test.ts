import { describe, expect, it } from 'vitest';
import {
  answerText,
  comparable,
  laughsAreIn,
  makeChoices,
  MIN_CHOICES,
  nearlySame,
} from './guessing.ts';

describe('comparing answers', () => {
  it.each([
    ['The Eiffel Tower', 'eiffel tower'],
    ['Ein Känguru', 'kanguru'],
    ['uma maçã', 'MACA'],
    ['ice-cream', 'ice cream'],
    ['Straße', 'strasse'],
    ['a sandwich.', 'sandwich'],
    ['elephants', 'elefants'],
    ['chocolate', 'choclate'],
  ])('%s is the same as %s', (a, b) => {
    expect(nearlySame(a, b)).toBe(true);
  });

  it.each([
    ['cats', 'bats'],
    ['1912', '1913'],
    ['17 years', '71 years'],
    ['a red hat', 'a blue hat'],
    ['🙂', '🙃'],
  ])('%s differs from %s', (a, b) => {
    expect(nearlySame(a, b)).toBe(false);
  });

  it('keeps an answer that is only an article', () => {
    expect(comparable('The')).toBe('the');
  });

  it('drops the final full stop', () => {
    expect(answerText('Because of bees. ')).toBe('Because of bees');
  });
});

describe('the cards to choose from', () => {
  const decoys = ['cheese', 'a bicycle', 'the moon', 'soap'];
  const make = (lies: string[]) => {
    let seed = 1;
    return makeChoices({
      truth: 'glue',
      lies: lies.map((text, i) => ({ playerId: `p${i}`, text })),
      decoys,
      random: () => (seed = (seed * 48271) % 2147483647) / 2147483647,
      idPrefix: 'q1',
    });
  };

  it.each([0, 1, 3, 5, 8])('holds the truth and at least five cards with %i lies', (count) => {
    const cards = make(['rope', 'mud', 'hats', 'fog', 'tin', 'oil', 'wax', 'ink'].slice(0, count));
    expect(cards.filter((card) => card.kind === 'truth')).toHaveLength(1);
    expect(cards.length).toBe(Math.max(MIN_CHOICES, count + 1));
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
  });

  it('puts the same lie from two players on one card', () => {
    const merged = make(['Rope', 'the rope', 'mud']).find((card) => card.authors.length === 2)!;
    expect(merged.authors).toEqual(['p0', 'p1']);
  });

  it('adds no decoy that reads like an answer already there', () => {
    const texts = make(['chese']).map((card) => card.text);
    expect(texts).not.toContain('cheese');
  });
});

describe('waiting for laughs', () => {
  const players = [
    { id: 'a', connected: true },
    { id: 'b', connected: true },
    { id: 'gone', connected: false },
  ];
  const cards = [{ id: '1', text: 'x', kind: 'lie' as const, authors: ['a'] }];
  const done = (laughs: Record<string, string>) =>
    laughsAreIn({ participants: ['a', 'b', 'gone'], laughs }, players, cards);

  it('ends once everyone who could laugh has', () => {
    expect(done({})).toBe(false);
    // Nobody laughs at their own answer, and nobody waits for a lost phone.
    expect(done({ b: '1' })).toBe(true);
  });
});
