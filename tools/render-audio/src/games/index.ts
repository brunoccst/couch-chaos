/** Every game with a score of its own. A new game adds its file and one line here. */
import type { GameScore } from '../cue.ts';
import { badAnswers } from './bad-answers.ts';
import { handsOffTheCake } from './hands-off-the-cake.ts';
import { suspiciouslyTrue } from './suspiciously-true.ts';
import { thatWasntMe } from './that-wasnt-me.ts';
import { thatsNotAHorse } from './thats-not-a-horse.ts';

export const SCORES: readonly GameScore[] = [
  badAnswers,
  suspiciouslyTrue,
  thatsNotAHorse,
  handsOffTheCake,
  thatWasntMe,
];
