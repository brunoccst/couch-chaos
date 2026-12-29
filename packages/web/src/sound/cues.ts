/**
 * Which sound belongs to what the shared screen shows. Everything is worked out from the
 * view, and effects only from a change between two views, so a reload replays nothing.
 */
import type { ScreenView } from '@couch-chaos/protocol';
import manifest from '../shared/audio/cues.json';
import type { Cue, GameSound } from '../game-ui.ts';

const URLS = import.meta.glob<string>('../shared/audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});

type Loop = { start: number; end: number };
const files: Record<string, { file: string; loop?: Loop }> = manifest.cues;

/** The sounds that every game shares. */
export const SHARED_CUES: Record<string, Cue> = Object.fromEntries(
  Object.entries(files).map(([id, { file, loop }]) => [
    id,
    { url: URLS[`../shared/audio/${file}`]!, ...(loop && { loop }) },
  ]),
);

export function musicFor(view: ScreenView, game: GameSound): string | null {
  if (view.phase === 'lobby') return 'lobby';
  // An introduction plays once, so it would run out during a pause.
  if (view.pause && view.phase === 'intro') return 'lobby';
  return game.music(view);
}

export function levelFor(view: ScreenView, game: GameSound): number {
  if (view.pause) return 0.25;
  return view.phase === 'playing' && game.quiet?.(view) ? 0.4 : 1;
}

/** What was asked to play, whether or not the browser lets it be heard. Tests read this. */
export interface SoundLog {
  music: string | null;
  snare: boolean;
  effects: string[];
}

/** The last five seconds of a timer beep. */
export const COUNTDOWN_SECONDS = 5;

export function effectsFor(
  previous: ScreenView | null,
  next: ScreenView,
  game: GameSound,
): string[] {
  if (!previous) return [];
  const effects: string[] = [];

  if (next.phase === 'lobby' && previous.phase === 'lobby') {
    const known = new Set(previous.players.map((player) => player.id));
    for (const player of next.players) {
      if (!known.has(player.id)) effects.push(`pop-${player.seat + 1}`);
    }
  }
  if (next.intro && next.intro.step !== previous.intro?.step) effects.push('page-flip');
  if (next.phase === 'final' && previous.phase !== 'final') effects.push('cheer');

  return [...effects, ...game.effects(previous, next)];
}
