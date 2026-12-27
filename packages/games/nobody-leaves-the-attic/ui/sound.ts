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
  name: 'attic',
  making: ['haunt', 'write'],
  choosing: ['vote', 'catch'],
  arrive: {
    haunt: ['card-slap'],
    write: ['card-slap'],
    vote: ['card-deal'],
    result: ['win-sting'],
    catch: ['fanfare'],
    caught: ['drum-roll'],
    story: ['win-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    return { stage: game.stage, number: game.chapter, done: game.done };
  },
});
