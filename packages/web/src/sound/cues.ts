/**
 * Which sound belongs to what the shared screen shows. Everything is worked out from the
 * view, and effects only from a change between two views, so a reload replays nothing.
 */
import type { ScreenView } from '@couch-chaos/protocol';

export type Music = 'lobby' | 'intro' | 'answer' | 'vote' | 'final';

export function musicFor(view: ScreenView): Music | null {
  if (view.pause) return null;
  if (view.phase === 'lobby') return 'lobby';
  if (view.phase === 'intro') return 'intro';
  if (view.phase === 'final') return 'final';
  const stage = view.game?.stage;
  return stage === 'answer' || stage === 'vote' ? stage : null;
}

/** What was asked to play, whether or not the browser lets it be heard. Tests read this. */
export interface SoundLog {
  music: Music | null;
  snare: boolean;
  effects: string[];
}

/** The snare joins for the last ten seconds of writing. */
export const SNARE_MS = 10_000;
/** The last five seconds of a timer beep. */
export const COUNTDOWN_SECONDS = 5;

export function effectsFor(previous: ScreenView | null, next: ScreenView): string[] {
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

  const game = next.game;
  if (!game) return effects;
  const before = previous.game?.round === game.round ? previous.game : null;
  const entered = before?.stage !== game.stage;

  if (entered) {
    if (game.stage === 'prompt') effects.push('fanfare', 'card-slap');
    if (game.stage === 'vote') effects.push('card-deal');
    if (game.stage === 'results' && game.cards.length > 0) effects.push('drum-roll');
  } else if (game.done.length > before!.done.length) {
    effects.push(game.stage === 'answer' ? 'player-done' : 'ballot-drop');
  }

  if (game.stage === 'results' && before && game.reveal.step > before.reveal.step) {
    effects.push('card-turn');
    const hidden = new Set(before.cards.filter((card) => !card.result).map((card) => card.id));
    const turned = game.cards.filter((card) => card.result && hidden.has(card.id));
    if (turned.some((card) => card.result!.votes > 0)) effects.push('vote-land');
    if (turned.some((card) => card.result!.votes === 0)) effects.push('sad-trombone');
    if (game.reveal.step >= game.reveal.totalSteps) {
      const winners = game.cards.filter((card) => card.result?.winner).length;
      if (winners > 0) effects.push(winners > 1 ? 'tie-sting' : 'win-sting');
    }
  }
  return effects;
}
