import { stageSound } from '@couch-chaos/web/stage-sound';
import type { ScreenGame } from '../src/index.ts';
import manifest from './audio/cues.json';

export const sound = stageSound({
  manifest,
  urls: import.meta.glob<string>('./audio/*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  name: 'parade',
  making: ['ready', 'parade'],
  choosing: ['testify', 'answer'],
  arrive: {
    ready: ['card-slap'],
    parade: ['fanfare'],
    testify: ['drum-roll'],
    answer: ['card-deal'],
    reveal: ['win-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    return { stage: game.stage, number: game.round, done: game.done };
  },
});
