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
  name: 'cake',
  making: ['announce', 'talk'],
  choosing: ['grab'],
  // The calm sneaking returns for the reveal, not the chase.
  resting: 'write',
  watch(value) {
    const game = value as ScreenGame;
    return {
      stage: game.stage,
      done: game.done,
      cards: [],
      reveal: { step: 0, totalSteps: 1 },
      number: game.round,
    };
  },
});
