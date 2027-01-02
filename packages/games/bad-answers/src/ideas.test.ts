import { describe, expect, it } from 'vitest';
import { definition } from './definition.ts';
import { GENERAL_IDEAS, parsePrompts, STARTER_PROMPTS, type ScreenGame } from './index.ts';
import type { PlayerGame } from './index.ts';

const players = ['a', 'b', 'c'].map((id, seat) => ({
  id,
  name: id,
  seat,
  connected: true,
  rejoinToken: id,
}));
const context = {
  players,
  rounds: 3,
  language: 'en' as const,
  paused: false,
  elapsedMs: 0,
  random: () => 0.5,
};
const builtIn = JSON.stringify(
  [STARTER_PROMPTS[0]!].map(({ ideas, ...prompt }) => ({
    ...prompt,
    ideas: {
      en: ideas!.map((idea) => idea.en),
      de: ideas!.map((idea) => idea.de),
      'pt-BR': ideas!.map((idea) => idea['pt-BR']),
    },
  })),
);

/** The ideas each player is offered in the first round, after loading `own` prompts. */
function offered(own: string | null): PlayerGame['ideas'][] {
  const loaded = definition.create(builtIn);
  if (own !== null) loaded.useContent(own);
  const { module } = loaded;
  const started = module.start(context).state;
  const state = module.handle(started, { type: 'timeout' }, context).state;
  expect(module.screenView(state, context) as ScreenGame).not.toHaveProperty('ideas');
  return players.map(({ id }) => (module.playerView(state, id, context) as PlayerGame).ideas);
}

describe('answer ideas', () => {
  const ownIdeas = STARTER_PROMPTS[0]!.ideas!;

  it('gives each player three of their own', () => {
    const hands = offered(null);
    expect(hands.map((hand) => hand.length)).toEqual([3, 3, 3]);
    expect(new Set(hands.flat().map((idea) => idea.en)).size).toBe(9);
    for (const idea of hands.flat()) expect(ownIdeas).toContainEqual(idea);
  });

  it('keeps them for a built-in prompt left as it was in a host’s file', () => {
    const prompt = { ...STARTER_PROMPTS[0]!, ideas: undefined };
    for (const idea of offered(JSON.stringify([prompt])).flat()) {
      expect(ownIdeas).toContainEqual(idea);
    }
  });

  it('offers general ones for a prompt of the host’s without any', () => {
    for (const idea of offered('[{ "en": "Name a cloud." }]').flat()) {
      expect(GENERAL_IDEAS).toContainEqual(idea);
    }
  });

  it('reads a host’s own ideas, filling in the other languages', () => {
    const [prompt] = parsePrompts('[{ "en": "Name a cloud.", "ideas": { "de": ["Bob", ""] } }]');
    expect(prompt!.ideas).toEqual([{ en: 'Bob', de: 'Bob', 'pt-BR': 'Bob' }]);
  });
});
