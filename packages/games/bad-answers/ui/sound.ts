/** Which sound belongs to what happens in this game. */
import type { ScreenView } from '@couch-chaos/protocol';
import type { GameSound } from '@couch-chaos/web/game-ui';
import type { ScreenGame } from '../src/index.ts';
import manifest from './audio/cues.json';

const URLS = import.meta.glob<string>('./audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** The snare joins for the last ten seconds of writing. */
export const SNARE_MS = 10_000;

type Loop = { start: number; end: number };
const files: Record<string, { file: string; loop?: Loop }> = manifest.cues;

export const sound: GameSound = {
  cues: Object.fromEntries(
    Object.entries(files).map(([id, { file, loop }]) => [
      id,
      { url: URLS[`./audio/${file}`]!, ...(loop && { loop }) },
    ]),
  ),
  introStepSeconds: manifest.introStepSeconds,
  layers: { answer: 'answer-snare' },
  // Points tick while the number counts up.
  echoes: { 'vote-land': { cue: 'point-tick', delaysMs: [150, 300, 450, 600] } },
  // Each round starts with another section of the music in front.
  musicStart: (view) => {
    const game = view.game as ScreenGame | null;
    return game ? (game.round - 1) * manifest.sectionSeconds : 0;
  },

  music(view: ScreenView) {
    if (view.phase === 'intro') return 'intro';
    if (view.phase === 'final') return 'final';
    const stage = (view.game as ScreenGame | null)?.stage;
    if (!stage) return null;
    return stage === 'prompt' || stage === 'answer' ? 'answer' : 'vote';
  },
  quiet(view) {
    const stage = (view.game as ScreenGame | null)?.stage;
    return stage === 'prompt' || stage === 'results';
  },

  effects(previous, next) {
    const game = next.game as ScreenGame | null;
    if (!previous || !game) return [];
    const effects: string[] = [];
    const last = previous.game as ScreenGame | null;
    const before = last?.round === game.round ? last : null;
    const entered = before?.stage !== game.stage;

    if (entered) {
      if (game.stage === 'prompt') effects.push('fanfare', 'card-slap');
      if (game.stage === 'vote') effects.push('card-deal', 'skid');
      if (game.stage === 'results' && game.cards.length > 0) effects.push('drum-roll');
    } else if (game.done.length > before!.done.length) {
      effects.push(game.stage === 'answer' ? 'player-done' : 'ballot-drop');
    }

    if (game.stage === 'results' && before && game.reveal.step > before.reveal.step) {
      effects.push('card-turn');
      const hidden = new Set(before.cards.filter((card) => !card.result).map((card) => card.id));
      const turned = game.cards.filter((card) => card.result && hidden.has(card.id));
      if (turned.some((card) => card.result!.votes > 0)) effects.push('vote-land');
      if (turned.some((card) => card.result!.votes === 0)) {
        effects.push('whistle', 'slam', 'spring', 'birds');
      }
      if (game.reveal.step >= game.reveal.totalSteps) {
        const winners = game.cards.filter((card) => card.result?.winner).length;
        if (winners > 0) effects.push('stretch', winners > 1 ? 'tie-sting' : 'win-sting');
      }
    }
    return effects;
  },

  timed(view) {
    const stage = (view.game as ScreenGame | null)?.stage;
    if (stage !== 'answer' && stage !== 'vote') return null;
    return { layerFromMs: stage === 'answer' ? SNARE_MS : null };
  },
};
