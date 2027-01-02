import type { About } from '@couch-chaos/core';

export const about: About = {
  intent: 'Work together while everyone wants something else',
  goal: 'Get your secret wish without toppling the tower',
  rules: 'Add furniture in secret, talk, then guess a wish',
  mechanic: 'Secret wishes on a shared tower',
  points: '200 for your wish, 100 for guessing one, nothing if it falls',
  sides: 'Everyone for themselves, but all lose if it falls',
  minutes: 7,
  filters: ['talking', 'bluffing', 'no-typing', 'teamwork'],
};
