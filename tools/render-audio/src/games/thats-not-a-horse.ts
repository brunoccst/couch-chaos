import { sketchFinal, sketchGuess, sketchIntro, sketchWrite } from '../music.ts';
import { guessingScore } from './guessing.ts';

export const thatsNotAHorse = guessingScore('games/thats-not-a-horse', 'sketch', {
  intro: sketchIntro,
  write: sketchWrite,
  guess: sketchGuess,
  final: sketchFinal,
});
