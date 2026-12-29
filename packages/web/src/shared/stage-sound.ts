/** The sound of a game that goes from stage to stage: a piece of music and effects for each. */
import type { ScreenView } from '@couch-chaos/protocol';
import type { GameSound } from '../game-ui.ts';
import type { GuessingCues } from './guessing-sound.ts';

export interface Watched {
  stage: string;
  /** Which chapter, trial or round it is. Each starts further into the music. */
  number: number;
  done: readonly string[];
}

export function stageSound(options: {
  manifest: GuessingCues;
  /** Where the built files are, by their path from the game's audio folder. */
  urls: Record<string, string>;
  /** The start of the music cue names of this game. */
  name: string;
  /** Stages with the busy music, then stages with the quiet music. Both are timed. */
  making: readonly string[];
  choosing: readonly string[];
  /** The effects played on arriving at a stage. */
  arrive: Record<string, readonly string[]>;
  watch(game: unknown): Watched;
}): GameSound {
  const { manifest, urls, name, making, choosing, arrive } = options;
  const running = (view: ScreenView) => (view.game ? options.watch(view.game) : null);
  return {
    cues: Object.fromEntries(
      Object.entries(manifest.cues).map(([id, { file, loop }]) => [
        id,
        { url: urls[`./audio/${file}`]!, ...(loop && { loop }) },
      ]),
    ),
    introStepSeconds: manifest.introStepSeconds,
    layers: {},
    echoes: {},

    music(view) {
      if (view.phase === 'intro') return `${name}-intro`;
      if (view.phase === 'final') return `${name}-final`;
      const stage = running(view)?.stage;
      if (stage === undefined) return null;
      if (making.includes(stage)) return `${name}-write`;
      return `${name}-guess`;
    },

    effects(previous, next) {
      const game = running(next);
      if (!previous || !game) return [];
      const before = running(previous);
      if (before?.stage !== game.stage || before.number !== game.number) {
        return [...(arrive[game.stage] ?? [])];
      }
      if (game.done.length <= before.done.length) return [];
      return [choosing.includes(game.stage) ? 'ballot-drop' : 'player-done'];
    },

    quiet(view) {
      const stage = running(view)?.stage;
      return !!stage && !making.includes(stage) && !choosing.includes(stage);
    },

    musicStart(view) {
      if (view.phase !== 'playing') return 0;
      const number = running(view)?.number ?? 1;
      return (number - 1) * (manifest.sectionSeconds ?? 0);
    },

    timed(view) {
      const stage = running(view)?.stage;
      return stage !== undefined && (making.includes(stage) || choosing.includes(stage))
        ? { layerFromMs: null }
        : null;
    },
  };
}
