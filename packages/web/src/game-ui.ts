/**
 * What a game gives the shared pages. A game draws into an element of its own, so that it
 * does not have to share a copy of Preact with the pages around it.
 */
import type { Language } from '@couch-chaos/core';
import type { ClientMessage, PlayerView, ScreenView } from '@couch-chaos/protocol';
import type { GameColours } from './shared/theme.ts';

export interface ScreenProps {
  view: ScreenView;
}

export interface PhoneProps {
  view: PlayerView;
  language: Language;
  online: boolean;
  send(message: ClientMessage): void;
}

export interface Cue {
  url: string;
  /** Loop points in seconds, for cues that repeat. */
  loop?: { start: number; end: number };
}

export interface GameSound {
  cues: Record<string, Cue>;
  /** How far into the introduction music each of its steps starts, per step. */
  introStepSeconds: number;
  /** A second track that joins a piece of music near the end of its stage. */
  layers: Record<string, string>;
  /** Sounds that repeat after another one, at these delays. */
  echoes: Record<string, { cue: string; delaysMs: number[] }>;
  /** The music while the game is played, or null. */
  music(view: ScreenView): string | null;
  /** True while the music stays under what happens, such as results. */
  quiet?(view: ScreenView): boolean;
  /** How far into a loop to begin it, in seconds, so that each turn sounds different. */
  musicStart?(view: ScreenView): number;
  effects(previous: ScreenView | null, next: ScreenView): string[];
  /**
   * Set while a timer runs that people should hear running out. `layerFromMs` is the time
   * left at which the second track joins, or null.
   */
  timed(view: ScreenView): { layerFromMs: number | null } | null;
}

export interface GameUi {
  id: string;
  /** The drawing behind the shared screen. */
  backdrop(): string;
  /*
   * A game's own look. All of it is optional: without it, the game looks like the shared
   * pages. See docs/game-looks.md.
   */
  /** Stands for the game in the lobby, as a square SVG. */
  icon?(): string;
  /** Replaces shared colours while the game runs. */
  colours?: GameColours;
  /** Changes whenever the shared screen should play the game's scene change. */
  scene?(view: ScreenView): string;
  /** The heading over the final ranking. */
  finalTitle?(language: Language): string;
  /** Everyone won or lost as one, so the end gives nobody a place. */
  together?: boolean;
  howToPlay(language: Language): string[];
  /** What the host picks in the lobby, if not "Rounds". */
  lengthLabel?(language: Language): string;
  /** How one of the lengths is written, if not as its number. */
  lengthName?(choice: number, language: Language): string;
  /** Changes whenever something new starts to move in the running game. */
  moment(view: ScreenView): string;
  /** One step of the introduction. */
  intro(stepId: string, language: Language): { art: string; text: string };
  /** Draws the running game into the element. Null takes it away again. */
  drawScreen(element: Element, props: ScreenProps | null): void;
  drawPhone(element: Element, props: PhoneProps | null): void;
  sound: GameSound;
}
