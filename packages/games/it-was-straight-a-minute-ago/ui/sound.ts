import type { GameSound } from '@couch-chaos/web/kit';
import { stageSound } from '@couch-chaos/web/stage-sound';
import { lean, type ScreenGame } from '../src/index.ts';
import manifest from './audio/cues.json';

const staged = stageSound({
  manifest,
  urls: import.meta.glob<string>('./audio/*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  name: 'site',
  making: ['pick'],
  choosing: ['guess'],
  arrive: {
    wish: ['card-slap'],
    pick: ['card-deal'],
    drop: ['drum-roll'],
    talk: ['page-flip'],
    guess: ['card-deal'],
    stood: ['win-sting'],
    fell: ['sad-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    const stage = game.stage === 'result' ? (game.fallen ? 'fell' : 'stood') : game.stage;
    return { stage, number: game.tower * 10 + game.floor, done: game.done ?? [] };
  },
});

const game = (view: Parameters<GameSound['effects']>[1] | null) =>
  (view?.game ?? null) as ScreenGame | null;

export const sound: GameSound = {
  ...staged,
  effects(previous, next) {
    const now = game(next);
    const before = game(previous);
    const effects = staged.effects(previous, next);
    if (now && before && now.stage === 'drop' && before.stage !== 'drop') {
      // The tower creaks when it is close to going, and crashes when it does.
      if (now.fallen) effects.push('fanfare');
      else if (Math.abs(lean(now.floors)) > now.limit * 0.6) effects.push('creak');
    }
    return effects;
  },
};
