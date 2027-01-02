import type { Effect, GameContext, GameEvent, GameModule } from './game.ts';
import type { Language } from './language.ts';
import {
  addBot,
  claim,
  findByToken,
  join,
  MIN_PLAYERS,
  people,
  setConnected,
  type JoinResult,
  type Player,
  type PlayerId,
} from './lobby.ts';

export const ROUND_CHOICES = [3, 5, 7] as const;
export const DEFAULT_ROUNDS = 5;
/** How long into a stage the first bot acts, and how long after it each further one. */
export const BOT_FIRST_MS = { from: 1500, to: 3000 };
export const BOT_NEXT_MS = { from: 300, to: 900 };

export type Phase = 'lobby' | 'intro' | 'playing' | 'final';
/** Why the clock is stopped. */
export type Pause = 'host' | 'too-few';

export interface SessionPorts {
  /** Milliseconds. Only differences matter. */
  now(): number;
  random(): number;
  newSecret(): string;
}

export interface Standing {
  id: PlayerId;
  name: string;
  seat: number;
  bot?: true;
  score: number;
  /** 1 is first. Tied players share a rank. */
  rank: number;
}

/** Everything a session knows, as plain data that survives JSON. */
export interface SessionSnapshot<State> {
  phase: Phase;
  players: Player[];
  language: Language;
  rounds: number;
  turn: number;
  pause: Pause | null;
  introStep: number;
  ready: PlayerId[];
  scores: [PlayerId, number][];
  game: State | null;
  timer: { endsAt: number; durationMs: number } | null;
  pausedRemainingMs: number;
  shownIntros: string[];
}

/**
 * Players, scores, timers and the order of phases, for any game.
 * Methods that return a boolean return true if something visible changed.
 */
export class Session<State, Command, ScreenGame, PlayerGame> {
  phase: Phase = 'lobby';
  players: Player[] = [];
  language: Language = 'en';
  rounds: number = DEFAULT_ROUNDS;
  /** Counts stages, so that one "skip" sent twice cannot skip twice. */
  turn = 0;
  pause: Pause | null = null;
  introStep = 0;
  readonly ready = new Set<PlayerId>();

  private readonly scores = new Map<PlayerId, number>();
  private game: State | null = null;
  private timer: { endsAt: number; durationMs: number } | null = null;
  private pausedRemainingMs = 0;
  /** The games whose introduction has been shown. */
  private readonly shownIntros = new Set<string>();
  // The bots' clock. It is not saved: after a reload it starts afresh.
  /** When the next bot acts, or null while none has anything to do. */
  private botAt: number | null = null;
  /** Bots whose move was ignored. They are left alone until the next stage. */
  private readonly stuckBots = new Set<PlayerId>();

  private module: GameModule<State, Command, ScreenGame, PlayerGame>;
  private readonly ports: SessionPorts;

  constructor(module: GameModule<State, Command, ScreenGame, PlayerGame>, ports: SessionPorts) {
    this.module = module;
    this.ports = ports;
    this.rounds = module.length?.standard ?? DEFAULT_ROUNDS;
  }

  // Saving

  snapshot(): SessionSnapshot<State> {
    return {
      phase: this.phase,
      players: this.players,
      language: this.language,
      rounds: this.rounds,
      turn: this.turn,
      pause: this.pause,
      introStep: this.introStep,
      ready: [...this.ready],
      scores: [...this.scores],
      game: this.game,
      timer: this.timer,
      pausedRemainingMs: this.pausedRemainingMs,
      shownIntros: [...this.shownIntros],
    };
  }

  /**
   * Carries on from a snapshot. The clock of the ports must be the same one, because
   * running timers are saved as the time at which they end.
   */
  restore(saved: SessionSnapshot<State>): void {
    this.phase = saved.phase;
    this.players = saved.players;
    this.language = saved.language;
    this.rounds = saved.rounds;
    this.turn = saved.turn;
    this.pause = saved.pause;
    this.introStep = saved.introStep;
    this.ready.clear();
    for (const id of saved.ready) this.ready.add(id);
    this.scores.clear();
    for (const [id, score] of saved.scores) this.scores.set(id, score);
    this.game = saved.game;
    this.timer = saved.timer && { ...saved.timer };
    this.pausedRemainingMs = saved.pausedRemainingMs;
    this.shownIntros.clear();
    for (const id of saved.shownIntros) this.shownIntros.add(id);
    this.restartBots();
  }

  // Players

  join(name: string): JoinResult {
    const result = join(this.players, name, () => this.ports.newSecret());
    if (result.ok) {
      this.players = result.players;
      if (result.dropped !== undefined) this.forget(result.dropped);
      this.rosterChanged();
    }
    return result;
  }

  /** In the lobby only. */
  addBot(): boolean {
    if (this.phase !== 'lobby') return false;
    const result = addBot(this.players, () => this.ports.newSecret());
    if (!result) return false;
    this.players = result.players;
    return true;
  }

  claim(name: string): Player | null {
    const result = claim(this.players, name, () => this.ports.newSecret());
    if (!result) return null;
    this.players = result.players;
    this.rosterChanged();
    return result.player;
  }

  findByToken(token: string): Player | undefined {
    return findByToken(this.players, token);
  }

  setConnected(id: PlayerId, connected: boolean): void {
    this.players = setConnected(this.players, id, connected);
    this.rosterChanged();
  }

  remove(id: PlayerId): boolean {
    if (!this.players.some((player) => player.id === id)) return false;
    this.players = this.players.filter((player) => player.id !== id);
    this.forget(id);
    this.rosterChanged();
    return true;
  }

  // The host's controls

  setLanguage(language: Language): boolean {
    this.language = language;
    return true;
  }

  /** How long a game can be, for the host to pick from. */
  roundChoices(): readonly number[] {
    return this.module.length?.choices ?? ROUND_CHOICES;
  }

  setRounds(rounds: number): boolean {
    if (this.phase !== 'lobby' || !this.roundChoices().includes(rounds)) {
      return false;
    }
    this.rounds = rounds;
    return true;
  }

  /** Switches to another game's rules, in the lobby only. The players stay. */
  useGame(module: GameModule<State, Command, ScreenGame, PlayerGame>): boolean {
    if (this.phase !== 'lobby') return false;
    // Each game has lengths of its own.
    if (module.id !== this.module.id) this.rounds = module.length?.standard ?? DEFAULT_ROUNDS;
    this.module = module;
    return true;
  }

  /** Enough players, at least one of them a person, and a game that knows the bots there. */
  canStart(): boolean {
    const connected = this.players.filter((player) => player.connected);
    if (connected.length < MIN_PLAYERS || !connected.some((player) => !player.bot)) return false;
    return this.module.botMove !== undefined || !this.players.some((player) => player.bot);
  }

  /** From the lobby. The introduction is shown once, until the host app closes. */
  start(): boolean {
    if (this.phase !== 'lobby' || !this.canStart()) return false;
    this.scores.clear();
    if (this.shownIntros.has(this.module.id) || this.module.introSteps.length === 0) {
      this.startGame();
    } else {
      this.phase = 'intro';
      this.showIntroStep(0);
    }
    return true;
  }

  playAgain(): boolean {
    if (this.phase !== 'final' || !this.canStart()) return false;
    this.scores.clear();
    this.startGame();
    return true;
  }

  /** Whether skipping now would take nothing from anyone. */
  skipIsHarmless(): boolean {
    if (this.pause) return false;
    if (this.phase === 'intro') return true;
    if (this.phase !== 'playing' || this.game === null) return false;
    return this.module.nobodyBusy?.(this.game, this.context()) ?? false;
  }

  /** Ends the introduction, or moves the game on. `turn` is the stage the sender saw. */
  skip(turn: number): boolean {
    if (turn !== this.turn || this.pause) return false;
    if (this.phase === 'intro') this.startGame();
    else if (this.phase === 'playing') this.dispatch({ type: 'skip' });
    else return false;
    return true;
  }

  setPaused(paused: boolean): boolean {
    if (this.phase !== 'intro' && this.phase !== 'playing') return false;
    if (paused) {
      if (this.pause === 'host') return false;
      this.stopClock('host');
    } else {
      if (this.pause !== 'host') return false;
      if (this.canStart()) this.restartClock();
      else this.pause = 'too-few';
    }
    return true;
  }

  /** Back to the lobby, from the middle of a game or from the final scoreboard. */
  toLobby(): boolean {
    if (this.phase === 'lobby') return false;
    this.phase = 'lobby';
    this.game = null;
    this.timer = null;
    this.pause = null;
    this.scores.clear();
    this.ready.clear();
    this.turn += 1;
    return true;
  }

  // Players' actions

  /** "Got it" during the introduction. */
  markReady(id: PlayerId): boolean {
    if (this.phase !== 'intro' || this.ready.has(id)) return false;
    if (!this.players.some((player) => player.id === id)) return false;
    this.ready.add(id);
    this.startIfEveryoneReady();
    return true;
  }

  command(playerId: PlayerId, data: unknown): boolean {
    if (this.phase !== 'playing') return false;
    const command = this.module.parseCommand(data);
    if (command === null) return false;
    return this.dispatch({ type: 'command', playerId, command });
  }

  // Time

  /** When wake() should next be called, or null. */
  wakeAt(): number | null {
    if (this.pause !== null || !this.timer) return null;
    return Math.min(this.timer.endsAt, this.botAt ?? this.timer.endsAt);
  }

  wake(): boolean {
    const due = this.wakeAt();
    if (due === null || this.ports.now() < due) return false;
    if (this.ports.now() < this.timer!.endsAt) return this.moveBot();
    this.timer = null;
    if (this.phase === 'intro') {
      if (this.introStep + 1 < this.module.introSteps.length) {
        this.showIntroStep(this.introStep + 1);
      } else {
        this.startGame();
      }
    } else if (this.phase === 'playing') {
      this.dispatch({ type: 'timeout' });
    }
    return true;
  }

  // What to show

  clock(): { remainingMs: number; totalMs: number } | null {
    if (!this.timer) return null;
    const remaining = this.pause ? this.pausedRemainingMs : this.timer.endsAt - this.ports.now();
    return { remainingMs: Math.max(0, remaining), totalMs: this.timer.durationMs };
  }

  standings(): Standing[] {
    const standings = this.players.map(({ id, name, seat, bot }) => ({
      id,
      name,
      seat,
      ...(bot && { bot }),
      score: this.scores.get(id) ?? 0,
      rank: 0,
    }));
    standings.sort((a, b) => b.score - a.score || a.seat - b.seat);
    standings.forEach((standing, i) => {
      const previous = standings[i - 1];
      standing.rank = previous?.score === standing.score ? previous.rank : i + 1;
    });
    return standings;
  }

  introStepId(): string {
    return this.module.introSteps[this.introStep]?.id ?? '';
  }

  introSteps(): number {
    return this.module.introSteps.length;
  }

  screenGame(): ScreenGame | null {
    return this.game === null ? null : this.module.screenView(this.game, this.context());
  }

  playerGame(id: PlayerId): PlayerGame | null {
    return this.game === null ? null : this.module.playerView(this.game, id, this.context());
  }

  // Inside

  private context(): GameContext {
    return {
      players: this.players,
      rounds: this.rounds,
      language: this.language,
      paused: this.pause !== null,
      elapsedMs: this.timer ? this.timer.durationMs - this.clock()!.remainingMs : 0,
      random: () => this.ports.random(),
    };
  }

  private showIntroStep(step: number): void {
    this.introStep = step;
    this.startClock(this.module.introSteps[step]!.durationMs);
  }

  private startGame(): void {
    this.shownIntros.add(this.module.id);
    this.ready.clear();
    this.phase = 'playing';
    this.pause = null;
    const step = this.module.start(this.context());
    this.game = step.state;
    this.apply(step.effects);
    if (!this.canStart()) this.stopClock('too-few');
  }

  private dispatch(event: GameEvent<Command>): boolean {
    if (this.game === null) return false;
    const before = this.turn;
    const step = this.module.handle(this.game, event, this.context());
    this.game = step.state;
    this.apply(step.effects);
    // What someone did may give a bot something to do.
    if (event.type === 'command' && !step.quiet) this.wakeBots();
    return this.turn !== before || !step.quiet;
  }

  private apply(effects: readonly Effect[]): void {
    for (const effect of effects) {
      if (effect.type === 'timer') {
        this.startClock(effect.durationMs);
      } else if (effect.type === 'award') {
        this.scores.set(effect.playerId, (this.scores.get(effect.playerId) ?? 0) + effect.points);
      } else {
        this.phase = 'final';
        this.game = null;
        this.timer = null;
        this.turn += 1;
      }
    }
  }

  private startClock(durationMs: number): void {
    this.turn += 1;
    this.timer = { endsAt: this.ports.now() + durationMs, durationMs };
    this.restartBots();
  }

  private stopClock(reason: Pause): void {
    if (!this.pause && this.timer) {
      this.pausedRemainingMs = Math.max(0, this.timer.endsAt - this.ports.now());
    }
    this.pause = reason;
  }

  private restartClock(): void {
    this.pause = null;
    if (this.timer) this.timer.endsAt = this.ports.now() + this.pausedRemainingMs;
    this.restartBots();
    this.rosterChanged();
  }

  /** Bots have nothing to read. */
  private startIfEveryoneReady(): void {
    if (this.phase !== 'intro' || this.pause) return;
    const connected = people(this.players).filter((player) => player.connected);
    if (connected.every((player) => this.ready.has(player.id))) this.startGame();
  }

  private forget(id: PlayerId): void {
    this.scores.delete(id);
    this.ready.delete(id);
  }

  /** A moment from now, at random within the range. */
  private soon({ from, to }: { from: number; to: number }): number {
    return this.ports.now() + from + Math.floor(this.ports.random() * (to - from));
  }

  private hasBots(): boolean {
    return this.players.some((player) => player.bot);
  }

  /** For a new stage, and when the clock runs again. */
  private restartBots(): void {
    this.stuckBots.clear();
    this.botAt = this.hasBots() ? this.soon(BOT_FIRST_MS) : null;
  }

  private wakeBots(): void {
    if (this.botAt === null && this.hasBots()) this.botAt = this.soon(BOT_NEXT_MS);
  }

  /** Lets the first bot that has something to do, do it. */
  private moveBot(): boolean {
    this.botAt = null;
    if (this.phase !== 'playing' || this.game === null || !this.module.botMove) return false;
    for (const bot of this.players) {
      if (!bot.bot || this.stuckBots.has(bot.id)) continue;
      const commands = this.module.botMove(this.game, bot.id, this.context());
      if (commands.length === 0) continue;
      const stage = this.turn;
      const before = this.game;
      let changed = false;
      for (const command of commands) {
        // A command may end the stage, and the rest were meant for it.
        if (this.turn !== stage) break;
        changed = this.dispatch({ type: 'command', playerId: bot.id, command }) || changed;
      }
      if (this.turn === stage) {
        if (this.game === before) this.stuckBots.add(bot.id);
        this.botAt = this.soon(BOT_NEXT_MS);
      }
      return changed;
    }
    if (this.module.botsWaiting?.(this.game)) this.botAt = this.soon(BOT_NEXT_MS);
    return false;
  }

  private rosterChanged(): void {
    if (this.phase !== 'intro' && this.phase !== 'playing') return;
    if (this.pause === null && !this.canStart()) {
      this.stopClock('too-few');
    } else if (this.pause === 'too-few' && this.canStart()) {
      this.restartClock();
      return;
    }
    if (this.phase === 'intro') this.startIfEveryoneReady();
    // Also while paused, so that a removed player's answer and votes go.
    else this.dispatch({ type: 'roster' });
  }
}
