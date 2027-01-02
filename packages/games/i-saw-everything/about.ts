import type { About } from '@couch-chaos/core';

export const about: About = {
  intent: 'Trust your memory or a liar',
  goal: 'Remember right, or mislead as witness',
  rules: 'Watch a parade once, hear the witness, pick an answer',
  mechanic: 'Memory with one possible liar',
  points: '100 per right answer, up to 200 for the witness',
  sides: 'One against the rest, in turns',
  minutes: 7,
  filters: ['talking', 'bluffing', 'memory', 'no-typing'],
};
