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
  name: 'office',
  making: ['look', 'draw'],
  choosing: ['guess'],
  arrive: {
    ready: ['card-slap'],
    look: ['fanfare'],
    draw: ['card-deal'],
    guess: ['drum-roll'],
    found: ['win-sting'],
    lost: ['sad-sting'],
    together: ['win-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    const stage = game.result ? (game.result.found ? 'found' : 'lost') : game.stage;
    return { stage, number: game.turn, done: game.done };
  },
});
