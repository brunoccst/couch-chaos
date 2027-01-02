/**
 * The Dragon Is Only Napping: one player is a dragon over a hoard, and the others hold a finger
 * on their phones to fill their sacks. Whoever lets go in time keeps the gold. Whoever is still
 * holding when the dragon opens its eye drops it all, and the dragon gets it.
 */
import {
  seeded,
  shuffle,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type Language,
  type PlayerId,
} from '@couch-chaos/core';
import { MOST_TURNS, type Cave } from './content.ts';

export * from './content.ts';

export const READY_MS = 4500;
/** The longest the dragon may wait. Then its eye opens by itself. */
export const GRAB_MS = 20_000;
/** The dragon cannot look before this, so that everyone gets to take something. */
export const EARLIEST_LOOK_MS = 2500;
/** How long after the eye starts to open a finger may still come up. */
export const WAKE_MS = 1000;
export const CAUGHT_MS = 5000;
/** How often a dragon looks before the next one has its turn. */
export const LOOKS = 3;
/** Fake snorts per turn. */
export const SNORTS = 2;
/** As a length, every player is the dragon once. */
export const AUTO = 0;
/** A bot lets go after this long, and a bot dragon looks after this long. */
export const BOT_HOLD_MS = { from: 2000, to: 11_000 };
export const BOT_LOOK_MS = { from: 4000, to: 14_000 };
/** How often a fake snort makes a bot let go at once. */
export const BOT_JUMPY = 0.25;

export type Stage = 'ready' | 'grab' | 'wake' | 'caught';

/** The gold in a sack after holding for this long: it grows faster the longer it lasts. */
export function goldFor(ms: number): number {
  const seconds = Math.max(0, Math.min(ms, GRAB_MS)) / 1000;
  return 5 * Math.round((5 * seconds + 2 * seconds * seconds) / 5);
}

/** `turn` and `look` name the moment, so that a late command does not count for the next one. */
export type Command = { turn: number; look: number } & {
  kind: 'hold' | 'release' | 'snort' | 'peek';
};

export interface State {
  stage: Stage;
  /** Counts the dragons, from 1. */
  turn: number;
  total: number;
  /** From 1 to LOOKS. */
  look: number;
  language: Language;
  participants: PlayerId[];
  /** The order in which players are the dragon. */
  order: PlayerId[];
  dragon: PlayerId | null;
  cave: string;
  used: string[];
  /** Fake snorts used this turn. */
  snorts: number;
  /** How far into the grab each finger went down. */
  holding: Record<PlayerId, number>;
  /** What each has carried off in this look. */
  sacks: Record<PlayerId, number>;
  /** What each who was caught dropped. */
  dropped: Record<PlayerId, number>;
  /** How long this grab may last, and how far into it the dragon looked. */
  grabMs: number;
  lookedMs: number;
  /** How long a bot means to hold, from when it took hold. */
  plan: Record<PlayerId, number>;
  /** When a bot dragon snorts. */
  botSnorts: number[];
  /** Everything each has carried off, and been brought, in this game. */
  totals: Record<PlayerId, number>;
}

export interface Thief {
  id: PlayerId;
  /** How long the finger has been down, or null. */
  heldMs: number | null;
  sack: number;
  /** Only once the dragon has looked. */
  dropped: number | null;
}

export interface ScreenGame {
  stage: Stage;
  turn: number;
  total: number;
  look: number;
  language: Language;
  dragon: PlayerId | null;
  cave: string;
  snorts: number;
  thieves: Thief[];
  /** What the dragon got this time, once it has looked. */
  won: number | null;
}

export interface PlayerGame {
  stage: Stage;
  turn: number;
  look: number;
  language: Language;
  waiting: boolean;
  dragon: boolean;
  dragonName: string;
  /** How long this player's finger has been down, or null. */
  heldMs: number | null;
  sack: number;
  /** What this player dropped, or for the dragon what it got. Only once it has looked. */
  dropped: number | null;
  won: number | null;
  /** Only for the dragon. */
  snortsLeft: number;
  /** Only for the dragon: how long until it may look. */
  lookInMs: number;
}

export function createDragon(
  caves: readonly Cave[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });
  /** Caves given out since the app started, so that a second game gives others. */
  const seen = new Set<string>();

  const isBot = (context: GameContext, id: PlayerId | null) =>
    context.players.some((player) => player.id === id && player.bot);

  const between = (random: () => number, { from, to }: { from: number; to: number }) =>
    from + Math.floor(random() * (to - from));

  /** The next connected player in turn is the dragon. */
  function nextDragon(state: State, context: GameContext): GameStep<State> {
    const random = seeded(context.random);
    const participants = context.players.map((player) => player.id);
    const here = new Set(
      context.players.filter((player) => player.connected).map((player) => player.id),
    );
    const order = [...state.order, ...participants.filter((id) => !state.order.includes(id))];
    const dragon = order.find((id) => here.has(id)) ?? null;
    let fresh = caves.filter((cave) => !state.used.includes(cave.en));
    if (fresh.length === 0) fresh = [...caves];
    const cave = fresh[Math.floor(random() * fresh.length)]!;
    seen.add(cave.en);
    return {
      state: {
        ...state,
        stage: 'ready',
        turn: state.turn + 1,
        look: 1,
        participants,
        // To the back of the queue.
        order: dragon ? [...order.filter((id) => id !== dragon), dragon] : order,
        dragon,
        cave: cave[state.language],
        used: [...state.used, cave.en],
        snorts: 0,
        holding: {},
        sacks: {},
        dropped: {},
        plan: {},
      },
      effects: [timer(READY_MS)],
    };
  }

  function grab(state: State, context: GameContext): GameStep<State> {
    const random = seeded(context.random);
    const bot = isBot(context, state.dragon);
    const grabMs = bot ? between(random, BOT_LOOK_MS) : GRAB_MS;
    const snorts = bot
      ? Array.from({ length: SNORTS - state.snorts }, () => 1500 + Math.floor(random() * grabMs))
          .filter((at) => at < grabMs - 1000 && random() < 0.5)
          .sort((a, b) => a - b)
      : [];
    return {
      state: {
        ...state,
        stage: 'grab',
        holding: {},
        sacks: {},
        dropped: {},
        plan: {},
        grabMs,
        lookedMs: 0,
        botSnorts: snorts,
      },
      effects: [timer(grabMs)],
    };
  }

  /** Puts what a player holds into their sack, as it was at `atMs` of the grab. */
  function letGo(state: State, id: PlayerId, atMs: number): State {
    const since = state.holding[id];
    if (since === undefined) return state;
    const holding = { ...state.holding };
    delete holding[id];
    const sack = (state.sacks[id] ?? 0) + goldFor(atMs - since);
    return { ...state, holding, sacks: { ...state.sacks, [id]: sack } };
  }

  const wake = (state: State, lookedMs: number): GameStep<State> => ({
    state: { ...state, stage: 'wake', lookedMs },
    effects: [timer(WAKE_MS)],
  });

  /** The eye is open: whoever still holds drops it, and the dragon picks it up. */
  function caught(state: State, context: GameContext): GameStep<State> {
    const present = new Set(context.players.map((player) => player.id));
    const dropped: Record<PlayerId, number> = {};
    for (const [id, since] of Object.entries(state.holding)) {
      // A bot that meant to let go before the look did so, even if its turn had not come.
      const planned = state.plan[id];
      if (planned !== undefined && since + planned < state.lookedMs) continue;
      dropped[id] = goldFor(state.lookedMs - since);
    }
    let sacks = state.sacks;
    for (const id of Object.keys(state.holding)) {
      if (id in dropped) continue;
      sacks = { ...sacks, [id]: (sacks[id] ?? 0) + goldFor(state.plan[id]!) };
    }
    const won = Object.values(dropped).reduce((sum, gold) => sum + gold, 0);
    const earned = { ...sacks };
    if (state.dragon) earned[state.dragon] = won;
    const totals = { ...state.totals };
    const effects: Effect[] = [];
    for (const [id, points] of Object.entries(earned)) {
      if (!present.has(id) || points === 0) continue;
      totals[id] = (totals[id] ?? 0) + points;
      effects.push({ type: 'award', playerId: id, points });
    }
    return {
      state: { ...state, stage: 'caught', holding: {}, sacks, dropped, totals },
      effects: [...effects, timer(CAUGHT_MS)],
    };
  }

  function next(state: State, context: GameContext, atMs: number): GameStep<State> {
    switch (state.stage) {
      case 'ready':
        return grab(state, context);
      case 'grab':
        return wake(state, atMs);
      case 'wake':
        return caught(state, context);
      case 'caught':
        if (state.look < LOOKS) return grab({ ...state, look: state.look + 1 }, context);
        if (state.turn < state.total) return nextDragon(state, context);
        return { state, effects: [{ type: 'finish' }] };
    }
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.turn !== state.turn || command.look !== state.look) return ignored;
    if (!state.participants.includes(playerId)) return ignored;
    const dragon = playerId === state.dragon;

    // Letting go always counts while there is something to hold, even during a pause.
    if (command.kind === 'release') {
      if (dragon || state.holding[playerId] === undefined) return ignored;
      if (state.stage !== 'grab' && state.stage !== 'wake') return ignored;
      const at = state.stage === 'wake' ? state.lookedMs : context.elapsedMs;
      return { state: letGo(state, playerId, at), effects: [] };
    }
    if (context.paused || state.stage !== 'grab') return ignored;
    if (command.kind === 'hold') {
      if (dragon || state.holding[playerId] !== undefined) return ignored;
      const holding = { ...state.holding, [playerId]: context.elapsedMs };
      const plan = isBot(context, playerId)
        ? { ...state.plan, [playerId]: between(seeded(context.random), BOT_HOLD_MS) }
        : state.plan;
      return { state: { ...state, holding, plan }, effects: [] };
    }
    if (!dragon) return ignored;
    if (command.kind === 'peek') {
      if (context.elapsedMs < EARLIEST_LOOK_MS) return ignored;
      return wake(state, context.elapsedMs);
    }
    if (state.snorts >= SNORTS) return ignored;
    // A snort startles some bots into letting go.
    const random = seeded(context.random);
    const plan = { ...state.plan };
    for (const [id, since] of Object.entries(state.holding)) {
      if (plan[id] !== undefined && random() < BOT_JUMPY) plan[id] = context.elapsedMs - since;
    }
    return { state: { ...state, snorts: state.snorts + 1, plan }, effects: [] };
  }

  function roster(state: State, context: GameContext): GameStep<State> {
    const present = new Set(context.players.map((player) => player.id));
    const here = new Set(
      context.players.filter((player) => player.connected).map((player) => player.id),
    );
    let changed = state;
    // A phone that went away cannot let go, so what it holds is safe.
    if (state.stage === 'grab' || state.stage === 'wake') {
      const at = state.stage === 'wake' ? state.lookedMs : context.elapsedMs;
      for (const id of Object.keys(state.holding)) {
        if (!here.has(id)) changed = letGo(changed, id, at);
      }
    }
    if (!state.participants.every((id) => present.has(id))) {
      changed = {
        ...changed,
        participants: changed.participants.filter((id) => present.has(id)),
        order: changed.order.filter((id) => present.has(id)),
        holding: Object.fromEntries(
          Object.entries(changed.holding).filter(([id]) => present.has(id)),
        ),
      };
    }
    // Without its dragon there is nothing left to do in this cave.
    if (state.dragon !== null && !present.has(state.dragon) && !context.paused) {
      return nextDragon({ ...changed, turn: state.turn - 1 }, context);
    }
    return { state: changed, effects: [] };
  }

  const thieves = (state: State, context: GameContext): Thief[] =>
    context.players
      .filter((player) => player.id !== state.dragon && state.participants.includes(player.id))
      .map(({ id }) => {
        const since = state.holding[id];
        const until = state.stage === 'wake' ? state.lookedMs : context.elapsedMs;
        return {
          id,
          heldMs: since === undefined ? null : Math.max(0, until - since),
          sack: state.sacks[id] ?? 0,
          dropped: state.stage === 'caught' ? (state.dropped[id] ?? 0) : null,
        };
      });

  const wonBy = (state: State) =>
    state.stage === 'caught'
      ? Object.values(state.dropped).reduce((sum, gold) => sum + gold, 0)
      : null;

  return {
    id: 'the-dragon-is-only-napping',
    length: { choices: [AUTO, 3, 5, 7], standard: AUTO },
    introSteps: ['grab', 'let-go', 'eye', 'dragon'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, turn, look } = data as Record<string, unknown>;
      if (typeof turn !== 'number' || typeof look !== 'number') return null;
      const named = (['hold', 'release', 'snort', 'peek'] as const).find((each) => each === kind);
      return named ? { kind: named, turn, look } : null;
    },

    start(context) {
      const everyone = context.players.map((player) => player.id);
      const bots = new Set(context.players.filter((player) => player.bot).map(({ id }) => id));
      const random = seeded(context.random);
      const total =
        context.rounds === AUTO ? Math.min(MOST_TURNS, everyone.length) : context.rounds;
      return nextDragon(
        {
          stage: 'ready',
          turn: 0,
          total,
          look: 1,
          language: context.language,
          participants: [],
          // People are the dragon before bots, since it is the best part.
          order: shuffle(everyone, random).sort(
            (a, b) => Number(bots.has(a)) - Number(bots.has(b)),
          ),
          dragon: null,
          cave: '',
          used: [...seen],
          snorts: 0,
          holding: {},
          sacks: {},
          dropped: {},
          grabMs: GRAB_MS,
          lookedMs: 0,
          plan: {},
          botSnorts: [],
          totals: {},
        },
        context,
      );
    },

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster':
          return roster(state, context);
        case 'timeout':
          // The timer is gone by now: a grab that ran out lasted all of it.
          return next(state, context, state.grabMs);
        case 'skip':
          return next(state, context, context.elapsedMs);
      }
    },

    nobodyBusy: (state) => state.stage === 'ready' || state.stage === 'caught',

    botMove(state, botId, context) {
      if (state.stage !== 'grab' || !state.participants.includes(botId)) return [];
      const { turn, look } = state;
      if (botId === state.dragon) {
        // The eye of a bot opens when the grab runs out. Before that it only snorts.
        const at = state.botSnorts[state.snorts];
        return at !== undefined && context.elapsedMs >= at ? [{ kind: 'snort', turn, look }] : [];
      }
      const since = state.holding[botId];
      if (since === undefined) {
        // One go per look.
        return state.sacks[botId] === undefined ? [{ kind: 'hold', turn, look }] : [];
      }
      const planned = state.plan[botId] ?? BOT_HOLD_MS.from;
      return context.elapsedMs - since >= planned ? [{ kind: 'release', turn, look }] : [];
    },

    botsWaiting: (state) => state.stage === 'grab',

    screenView(state, context) {
      return {
        stage: state.stage,
        turn: state.turn,
        total: state.total,
        look: state.look,
        language: state.language,
        dragon: state.dragon,
        cave: state.cave,
        snorts: state.snorts,
        thieves: thieves(state, context),
        won: wonBy(state),
      };
    },

    playerView(state, playerId, context) {
      const dragon = state.dragon === playerId;
      const since = state.holding[playerId];
      const until = state.stage === 'wake' ? state.lookedMs : context.elapsedMs;
      return {
        stage: state.stage,
        turn: state.turn,
        look: state.look,
        language: state.language,
        waiting: !state.participants.includes(playerId),
        dragon,
        dragonName: context.players.find((player) => player.id === state.dragon)?.name ?? '',
        heldMs: since === undefined ? null : Math.max(0, until - since),
        sack: state.sacks[playerId] ?? 0,
        dropped: state.stage === 'caught' ? (state.dropped[playerId] ?? 0) : null,
        won: wonBy(state),
        snortsLeft: dragon ? SNORTS - state.snorts : 0,
        lookInMs:
          dragon && state.stage === 'grab' ? Math.max(0, EARLIEST_LOOK_MS - context.elapsedMs) : 0,
      };
    },
  };
}
