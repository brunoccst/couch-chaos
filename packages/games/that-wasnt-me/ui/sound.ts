import { guessingSound } from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import manifest from './audio/cues.json';

export const sound = guessingSound({
  manifest,
  urls: import.meta.glob<string>('./audio/*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  name: 'masks',
  making: ['write'],
  choosing: ['match'],
  watch(value) {
    const game = value as ScreenGame;
    return {
      stage: game.stage,
      done: game.done,
      reveal: game.reveal,
      number: game.question,
      // An answer that anyone guessed, rightly or wrongly, gets the sound of a vote.
      cards: game.cards.map(({ id, result }) => ({
        id,
        result: result && { pickedBy: [...result.correct, ...result.blamed] },
      })),
    };
  },
});
