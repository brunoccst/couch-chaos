import type { About } from '@couch-chaos/core';

export const about: About = {
  intent: 'Find out how well you know each other',
  goal: 'Match answers to people, get a friend blamed',
  rules: 'Answer truthfully but in a friend’s style, then match all answers',
  mechanic: 'Guess the author',
  points: '100 per right match, 100 per player misled',
  sides: 'Everyone for themselves',
  minutes: 13,
  filters: ['writing', 'bluffing', 'friends'],
};
