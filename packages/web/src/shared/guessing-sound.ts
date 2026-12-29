/** Which sound belongs to what happens in a game of invented answers. */
import type { ScreenView } from '@couch-chaos/protocol';
import type { GameSound } from '../game-ui.ts';

export interface GuessingCues {
  introStepSeconds: number;
  sectionSeconds?: number;
  cues: Record<string, { file: string; loop?: { start: number; end: number } }>;
}

interface Watched {
  stage: string;
  done: readonly string[];
  cards: readonly { id: string; result: { pickedBy: readonly string[] } | null }[];
  reveal: { step: number; totalSteps: number };
  /** Changes with each new question or drawing. */
  number: number;
}

export function guessingSound(options: {
  manifest: GuessingCues;
  /** Where the built files are, by their path from the game's audio folder. */
  urls: Record<string, string>;
  /** The start of the music cue names of this game. */
  name: string;
  /** Stages in which people make something up, then stages in which they choose. */
  making: readonly string[];
  choosing: readonly string[];
  /** The tune under every other stage, such as the reveal. */
  resting?: 'write' | 'guess';
  watch(game: unknown): Watched;
}): GameSound {
  const { manifest, urls, name, making, choosing, resting = 'guess' } = options;
  const running = (view: ScreenView) => (view.game ? options.watch(view.game).stage : null);
  return {
    cues: Object.fromEntries(
      Object.entries(manifest.cues).map(([id, { file, loop }]) => [
        id,
        { url: urls[`./audio/${file}`]!, ...(loop && { loop }) },
      ]),
    ),
    introStepSeconds: manifest.introStepSeconds,
    layers: {},
    echoes: { 'vote-land': { cue: 'point-tick', delaysMs: [150, 300, 450] } },

    music(view) {
      if (view.phase === 'intro') return `${name}-intro`;
      if (view.phase === 'final') return `${name}-final`;
      const stage = running(view);
      if (stage === null) return null;
      if (making.includes(stage)) return `${name}-write`;
      return `${name}-${choosing.includes(stage) ? 'guess' : resting}`;
    },

    effects(previous, next) {
      if (!previous || !next.game) return [];
      const game = options.watch(next.game);
      const last = previous.game ? options.watch(previous.game) : null;
      const before = last?.number === game.number ? last : null;
      const effects: string[] = [];
      if (before?.stage !== game.stage) {
        if (making.includes(game.stage)) effects.push('card-slap');
        if (choosing.includes(game.stage)) effects.push('card-deal');
        if (game.stage === 'reveal') effects.push('drum-roll');
        if (game.stage === 'laughs') effects.push('fanfare');
      } else if (game.done.length > before.done.length) {
        effects.push(choosing.includes(game.stage) ? 'ballot-drop' : 'player-done');
      }
      if (game.stage === 'reveal' && before && game.reveal.step > before.reveal.step) {
        effects.push('card-turn');
        const hidden = new Set(before.cards.filter((card) => !card.result).map((card) => card.id));
        const turned = game.cards.filter((card) => card.result && hidden.has(card.id));
        if (turned.some((card) => card.result!.pickedBy.length > 0)) effects.push('vote-land');
        if (game.reveal.step >= game.reveal.totalSteps) effects.push('win-sting');
      }
      return effects;
    },

    quiet(view) {
      const stage = running(view);
      return !!stage && !making.includes(stage) && !choosing.includes(stage);
    },

    musicStart(view) {
      if (!view.game || view.phase === 'intro' || view.phase === 'final') return 0;
      return (options.watch(view.game).number - 1) * (manifest.sectionSeconds ?? 0);
    },

    timed(view) {
      const stage = running(view);
      return stage !== null && (making.includes(stage) || choosing.includes(stage))
        ? { layerFromMs: null }
        : null;
    },
  };
}
