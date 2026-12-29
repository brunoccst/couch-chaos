/** Hands Off the Cake: say which treat you want, then grab one in secret. */
import {
  dealIdeas,
  onlyPlayers,
  shuffle,
  type Effect,
  type GameContext,
  type GameModule,
  type Language,
  type GameStep,
  type PlayerId,
} from '@couch-chaos/core';
import LINES from '../../../../content/hands-off-the-cake/lines.json' with { type: 'json' };
import type { Treat } from './treats.ts';

export { parseTreats } from './treats.ts';
export type { Treat } from './treats.ts';

export const ANNOUNCE_MS = 15_000;
export const TALK_MS = 20_000;
export const GRAB_MS = 10_000;
export const REVEAL_MS = 10_000;
export const KEPT_WORD_POINTS = 50;

/** The cheapest and dearest treat on any table, in steps of 50 from one to the other. */
const LOWEST = 100;
const HIGHEST = 300;
const STEP = 50;

/** The points of the treats on a table of `count`, cheapest first. */
export function tableValues(count: number): number[] {
  if (count <= 1) return [HIGHEST].slice(0, count);
  return Array.from(
    { length: count },
    (_, i) => LOWEST + Math.round((i * (HIGHEST - LOWEST)) / (count - 1) / STEP) * STEP,
  );
}

export type Stage = 'announce' | 'talk' | 'grab' | 'reveal';

/** `round` stops a command that arrives late from counting in the next one. */
export type Command = { round: number } & (
  { kind: 'announce'; treat: string } | { kind: 'grab'; treat: string; fork: boolean }
);

export interface TableTreat extends Treat {
  value: number;
}

export interface State {
  stage: Stage;
  round: number;
  /** Who was there when the round started. Later joiners wait. */
  participants: PlayerId[];
  table: TableTreat[];
  /** The treat worth double to each player, which only they know. */
  cravings: Record<PlayerId, string>;
  announced: Record<PlayerId, string>;
  grabs: Record<PlayerId, string>;
  /** Which lines each player is given to say, this round. */
  lines: Record<PlayerId, number[]>;
  /** Who raised their fork this round. */
  forks: Record<PlayerId, true>;
  /** Each player has one fork for the whole game. */
  forkSpent: Record<PlayerId, true>;
  /** Points each player got this round. */
  earned: Record<PlayerId, number>;
}

export interface TreatResult {
  treat: string;
  /** Everyone who reached for it. */
  grabbers: PlayerId[];
  forks: PlayerId[];
  /** Null if nobody reached for it, or it was squashed. */
  winner: PlayerId | null;
  points: number;
  craved: boolean;
  keptWord: boolean;
}

export interface ScreenGame {
  stage: Stage;
  round: number;
  rounds: number;
  /** True in the last round, where everything counts double. */
  double: boolean;
  table: TableTreat[];
  participants: PlayerId[];
  /** Who has announced, or grabbed. Never what was grabbed. */
  done: PlayerId[];
  /** Filled once everyone has had the chance to announce. */
  announced: Record<PlayerId, string>;
  results: TreatResult[] | null;
}

export interface PlayerGame {
  stage: Stage;
  round: number;
  rounds: number;
  double: boolean;
  /** True for a player who joined after the round started. */
  waiting: boolean;
  table: TableTreat[];
  craving: string | null;
  /** What this player could say, while everyone talks. */
  lines: Record<Language, string>[];
  announced: string | null;
  grabbed: string | null;
  hasFork: boolean;
  forked: boolean;
  /** Only once everything is revealed. */
  points: number | null;
}

/** Who gets each treat on the table, and what it is worth to them. */
export function resolve(state: State, double: boolean): TreatResult[] {
  const times = double ? 2 : 1;
  return state.table.map(({ id, value }) => {
    const grabbers = state.participants.filter((player) => state.grabs[player] === id);
    const forks = grabbers.filter((player) => state.forks[player]);
    const winner =
      grabbers.length === 1 ? grabbers[0]! : forks.length === 1 ? forks[0]! : (null as null);
    const craved = winner !== null && state.cravings[winner] === id;
    const keptWord = winner !== null && state.announced[winner] === id;
    const points =
      winner === null ? 0 : (value * (craved ? 2 : 1) + (keptWord ? KEPT_WORD_POINTS : 0)) * times;
    return { treat: id, grabbers, forks, winner, points, craved, keptWord };
  });
}

export function createHandsOffTheCake(
  treats: readonly Treat[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  function newRound(
    context: GameContext,
    round: number,
    forkSpent: Record<PlayerId, true>,
  ): GameStep<State> {
    const participants = context.players.map((player) => player.id);
    const chosen = shuffle(treats, context.random).slice(0, participants.length);
    const values = shuffle(tableValues(chosen.length), context.random);
    const table = chosen.map((treat, i) => ({ ...treat, value: values[i]! }));
    const cravings = Object.fromEntries(
      participants.map((id) => [id, table[Math.floor(context.random() * table.length)]!.id]),
    );
    return {
      state: {
        stage: 'announce',
        round,
        participants,
        table,
        cravings,
        lines: dealIdeas(
          [...LINES.en.keys()],
          context.players.filter((player) => !player.bot).map((player) => player.id),
          [],
          context.random,
        ),
        announced: {},
        grabs: {},
        forks: {},
        forkSpent,
        earned: {},
      },
      effects: [{ type: 'timer', durationMs: ANNOUNCE_MS }],
    };
  }

  const to = (state: State, stage: Stage, durationMs: number): GameStep<State> => ({
    state: { ...state, stage },
    effects: [{ type: 'timer', durationMs }],
  });

  function reveal(state: State, context: GameContext): GameStep<State> {
    const earned: Record<PlayerId, number> = {};
    const effects: Effect[] = [];
    for (const { winner, points } of resolve(state, state.round >= context.rounds)) {
      if (winner === null) continue;
      earned[winner] = points;
      effects.push({ type: 'award', playerId: winner, points });
    }
    // A raised fork is used up, whether or not anyone else wanted the treat.
    const forkSpent = { ...state.forkSpent, ...state.forks };
    effects.push({ type: 'timer', durationMs: REVEAL_MS });
    return { state: { ...state, stage: 'reveal', earned, forkSpent }, effects };
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'announce':
        return to(state, 'talk', TALK_MS);
      case 'talk':
        return to(state, 'grab', GRAB_MS);
      case 'grab':
        return reveal(state, context);
      case 'reveal':
        return state.round < context.rounds
          ? newRound(context, state.round + 1, state.forkSpent)
          : { state, effects: [{ type: 'finish' }] };
    }
  }

  /** Moves on early once every connected player in the round has acted. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused || (state.stage !== 'announce' && state.stage !== 'grab')) return null;
    const present = context.players.filter(
      (player) => player.connected && state.participants.includes(player.id),
    );
    const acted = state.stage === 'announce' ? state.announced : state.grabs;
    if (present.length === 0 || present.some((player) => acted[player.id] === undefined)) {
      return null;
    }
    return next(state, context);
  }

  /** Forgets everything belonging to players who were removed. */
  function dropRemoved(state: State, context: GameContext): State {
    const present = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => present.has(id))) return state;
    const keep = <Value>(record: Record<PlayerId, Value>) => onlyPlayers(record, present);
    return {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      cravings: keep(state.cravings),
      lines: keep(state.lines),
      announced: keep(state.announced),
      grabs: keep(state.grabs),
      forks: keep(state.forks),
      forkSpent: keep(state.forkSpent),
      earned: keep(state.earned),
    };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (context.paused || command.round !== state.round) return ignored;
    if (!state.participants.includes(playerId)) return ignored;
    if (!state.table.some((treat) => treat.id === command.treat)) return ignored;

    let changed: State;
    if (command.kind === 'announce') {
      if (state.stage !== 'announce' || state.announced[playerId] !== undefined) return ignored;
      changed = { ...state, announced: { ...state.announced, [playerId]: command.treat } };
    } else {
      if (state.stage !== 'grab' || state.grabs[playerId] !== undefined) return ignored;
      const fork = command.fork && !state.forkSpent[playerId];
      changed = {
        ...state,
        grabs: { ...state.grabs, [playerId]: command.treat },
        forks: fork ? { ...state.forks, [playerId]: true } : state.forks,
      };
    }
    return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
  }

  return {
    id: 'hands-off-the-cake',
    length: { choices: [6, 8, 10], standard: 8 },
    introSteps: ['crave', 'announce', 'grab', 'score'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, round, treat, fork } = data as Record<string, unknown>;
      if (typeof round !== 'number' || typeof treat !== 'string') return null;
      if (kind === 'announce') return { kind, round, treat };
      if (kind === 'grab' && typeof fork === 'boolean') return { kind, round, treat, fork };
      return null;
    },

    start: (context) => newRound(context, 1, {}),

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const changed = dropRemoved(state, context);
          return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
        }
        case 'timeout':
        case 'skip':
          return next(state, context);
      }
    },

    nobodyBusy: (state) => state.stage === 'reveal',

    botMove(state, botId, context) {
      if (!state.participants.includes(botId)) return [];
      const { round, table } = state;
      const some = (from: readonly TableTreat[]) =>
        from[Math.floor(context.random() * from.length)]!.id;
      const craving = state.cravings[botId]!;
      if (state.stage === 'announce' && state.announced[botId] === undefined) {
        // Half the time the craving, which others then have to believe.
        const treat = context.random() < 0.5 ? craving : some(table);
        return [{ kind: 'announce', round, treat }];
      }
      if (state.stage !== 'grab' || state.grabs[botId] !== undefined) return [];
      // Two times in three it keeps its word.
      const said = state.announced[botId];
      const others = table.filter((treat) => treat.id !== said);
      const keeps = said !== undefined && (context.random() < 2 / 3 || others.length === 0);
      const treat = keeps ? said : some(others.length > 0 ? others : table);
      const fork = !state.forkSpent[botId] && context.random() < 0.25;
      return [{ kind: 'grab', round, treat, fork }];
    },

    screenView(state, context) {
      const acted = state.stage === 'announce' ? state.announced : state.grabs;
      return {
        stage: state.stage,
        round: state.round,
        rounds: context.rounds,
        double: state.round >= context.rounds,
        table: state.table.map((treat) => ({ ...treat })),
        participants: [...state.participants],
        done: state.stage === 'announce' || state.stage === 'grab' ? Object.keys(acted) : [],
        announced: state.stage === 'announce' ? {} : { ...state.announced },
        results: state.stage === 'reveal' ? resolve(state, state.round >= context.rounds) : null,
      };
    },

    playerView(state, playerId, context) {
      const waiting = !state.participants.includes(playerId);
      return {
        stage: state.stage,
        round: state.round,
        rounds: context.rounds,
        double: state.round >= context.rounds,
        waiting,
        table: state.table.map((treat) => ({ ...treat })),
        craving: state.cravings[playerId] ?? null,
        // Every phone shows its own language, so a line goes out in all of them.
        lines:
          state.stage === 'talk'
            ? (state.lines[playerId] ?? []).map((i) => ({
                en: LINES.en[i]!,
                de: LINES.de[i]!,
                'pt-BR': LINES['pt-BR'][i]!,
              }))
            : [],
        announced: state.announced[playerId] ?? null,
        grabbed: state.grabs[playerId] ?? null,
        hasFork: !state.forkSpent[playerId],
        forked: state.forks[playerId] === true,
        points: state.stage === 'reveal' && !waiting ? (state.earned[playerId] ?? 0) : null,
      };
    },
  };
}
