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
  name: 'court',
  making: ['evidence', 'prepare'],
  choosing: ['prosecution', 'defence', 'vote', 'exhibit'],
  arrive: {
    evidence: ['fanfare', 'card-slap'],
    prepare: ['card-deal'],
    prosecution: ['fanfare'],
    defence: ['fanfare'],
    vote: ['card-deal'],
    verdict: ['fanfare', 'win-sting'],
    exhibit: ['page-flip'],
    closed: ['win-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    return { stage: game.stage, number: game.trial, done: game.done };
  },
});
