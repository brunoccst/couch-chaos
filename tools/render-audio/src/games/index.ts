/** Every game with a score of its own. A new game adds its file and one line here. */
import type { GameScore } from '../cue.ts';
import { attic } from './attic.ts';
import { badAnswers } from './bad-answers.ts';
import { cave } from './cave.ts';
import { court } from './court.ts';
import { handsOffTheCake } from './hands-off-the-cake.ts';
import { office } from './office.ts';
import { parade } from './parade.ts';
import { site } from './site.ts';
import { suspiciouslyTrue } from './suspiciously-true.ts';
import { thatWasntMe } from './that-wasnt-me.ts';
import { thatsNotAHorse } from './thats-not-a-horse.ts';

export const SCORES: readonly GameScore[] = [
  badAnswers,
  suspiciouslyTrue,
  thatsNotAHorse,
  attic,
  court,
  parade,
  handsOffTheCake,
  thatWasntMe,
  office,
  cave,
  site,
];
