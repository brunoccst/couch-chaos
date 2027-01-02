import type { GameSound } from '@couch-chaos/web/kit';
import { stageSound } from '@couch-chaos/web/stage-sound';
import type { ScreenGame } from '../src/index.ts';
import manifest from './audio/cues.json';

const staged = stageSound({
  manifest,
  urls: import.meta.glob<string>('./audio/*.mp3', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  name: 'cave',
  making: ['grab'],
  choosing: [],
  arrive: {
    ready: ['card-slap'],
    grab: ['card-deal'],
    wake: ['fanfare'],
    lost: ['sad-sting'],
    safe: ['win-sting'],
  },
  watch(value) {
    const game = value as ScreenGame;
    const stage = game.stage === 'caught' ? (game.won ? 'lost' : 'safe') : game.stage;
    // Who has carried something off and let go.
    const done = (game.thieves ?? [])
      .filter((thief) => thief.sack > 0 && thief.heldMs === null)
      .map((thief) => thief.id);
    return { stage, number: game.turn * 10 + game.look, done };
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
    if (now && before && now.look === before.look && now.snorts > before.snorts) {
      effects.push('drum-roll');
    }
    return effects;
  },
  // The drums start slowly for each look.
  musicStart: () => 0,
  // No ticking: nobody may hear how long the dragon can still wait.
  timed: () => null,
};
