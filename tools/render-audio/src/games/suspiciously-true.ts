import { caseFinal, caseGuess, caseIntro, caseWrite } from '../music.ts';
import { guessingScore } from './guessing.ts';

export const suspiciouslyTrue = guessingScore('games/suspiciously-true', 'case', {
  intro: caseIntro,
  write: caseWrite,
  guess: caseGuess,
  final: caseFinal,
});
