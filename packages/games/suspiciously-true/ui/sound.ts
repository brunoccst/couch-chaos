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
  name: 'case',
  making: ['choose', 'lie'],
  choosing: ['guess'],
  watch(value) {
    const game = value as ScreenGame;
    return { ...game, number: game.question };
  },
});
