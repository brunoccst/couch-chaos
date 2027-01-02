import type { Language } from './language.ts';
import type { Player, PlayerId } from './lobby.ts';

/** What the session tells a game. A game owns only its own rules. */
export interface GameContext {
  /** Everyone currently in the session, including disconnected players. */
  readonly players: readonly Player[];
  readonly rounds: number;
  /** The shared screen's language. A game that keeps one answer language reads it at the start. */
  readonly language: Language;
  /** While true, a game must not move to another stage or accept final answers. */
  readonly paused: boolean;
  /** How far into the running stage's timer the game is, in milliseconds. Pauses do not count. */
  readonly elapsedMs: number;
  /** A number from 0 up to but not including 1. */
  random(): number;
}

export type GameEvent<Command> =
  | { type: 'command'; playerId: PlayerId; command: Command }
  /** The timer the game asked for ran out. */
  | { type: 'timeout' }
  /** The host asked to move on. */
  | { type: 'skip' }
  /** Someone joined, left, connected or disconnected. */
  | { type: 'roster' };

export type Effect =
  /** Replaces the running timer. Every new stage starts one. */
  | { type: 'timer'; durationMs: number }
  | { type: 'award'; playerId: PlayerId; points: number }
  | { type: 'finish' };

export interface GameStep<State> {
  state: State;
  effects: Effect[];
  /** True if nothing that anyone sees has changed. */
  quiet?: boolean;
}

export interface IntroStep {
  id: string;
  durationMs: number;
}

export interface GameModule<State, Command, ScreenGame, PlayerGame> {
  id: string;
  introSteps: readonly IntroStep[];
  /** The lengths the host can pick in the lobby, if the game has its own. */
  length?: { choices: readonly number[]; standard: number };
  /** Returns null for anything that is not a command of this game. */
  parseCommand(data: unknown): Command | null;
  start(context: GameContext): GameStep<State>;
  handle(state: State, event: GameEvent<Command>, context: GameContext): GameStep<State>;
  /**
   * True while nobody has anything to do or to memorise, so that the player with the remote
   * may skip. Left out, that player can only skip the introduction.
   */
  nobodyBusy?(state: State, context: GameContext): boolean;
  /**
   * The commands a bot sends now, or none. They go through `handle` like a phone's. A bot
   * may only use what its own phone would show. Left out, the game cannot have bots.
   */
  botMove?(state: State, botId: PlayerId, context: GameContext): Command[];
  /**
   * True while a bot that has nothing to do now will have later in this stage without
   * anyone else doing anything, so that the bots are asked again.
   */
  botsWaiting?(state: State): boolean;
  /** Must not contain anything that players may not see yet. */
  screenView(state: State, context: GameContext): ScreenGame;
  playerView(state: State, playerId: PlayerId, context: GameContext): PlayerGame;
}

/** How a change to the content a host may edit went. */
export type ContentResult = { count: number } | { error: string };

/** A game, ready to be hosted. */
export interface LoadedGame {
  module: GameModule<unknown, unknown, unknown, unknown>;
  /** Replaces the content that a host may edit. Null goes back to what came with the game. */
  useContent(json: string | null): ContentResult;
}

/** What a game's rules script adds to the global list `couchChaosGames`. */
export interface GameDefinition {
  id: string;
  /** `content` is the text of the content file in the game's package. */
  create(content: string): LoadedGame;
}
