/**
 * It Was Straight a Minute Ago: everyone builds one tower of furniture, a floor at a time. Each
 * secretly picks a thing and a side, and they all drop at once. Each also has a secret wish for
 * the tower, and nobody scores if it falls.
 */
import {
  dealIdeas,
  onlyPlayers,
  seeded,
  shuffle,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type Language,
  type PlayerId,
} from '@couch-chaos/core';
import LINES from '../../../../content/it-was-straight-a-minute-ago/lines.json' with { type: 'json' };
import type { Site } from './content.ts';
import {
  allWishes,
  FLOORS,
  KINDS,
  lean,
  limitFor,
  met,
  SIDES,
  WEIGHTS,
  type Kind,
  type Piece,
  type Side,
  type Wish,
} from './wishes.ts';

export * from './content.ts';
export * from './wishes.ts';

export const WISH_MS = 8000;
export const PICK_MS = 20_000;
export const DROP_MS = 6000;
export const TALK_MS = 30_000;
export const GUESS_MS = 15_000;
export const RESULT_MS = 20_000;
export const WISH_POINTS = 200;
export const GUESS_POINTS = 100;
/** How many things each player chooses from on a floor, and wishes they choose from. */
export const OFFERS = 3;

export type Stage = 'wish' | 'pick' | 'drop' | 'talk' | 'guess' | 'result';

/** `tower` and `floor` name the moment, so that a late command does not count for the next one. */
export type Command = { tower: number; floor: number } & (
  { kind: 'place'; offer: number; side: Side } | { kind: 'guess'; wish: number }
);

export interface Guess {
  target: PlayerId;
  /** The target's wish among others that nobody has. */
  wishes: Wish[];
}

export interface State {
  stage: Stage;
  /** Counts the towers, from 1. */
  tower: number;
  towers: number;
  /** From 1 to FLOORS. */
  floor: number;
  language: Language;
  site: string;
  used: string[];
  participants: PlayerId[];
  limit: number;
  /** What has dropped, floor by floor, in an order that says nothing about who. */
  floors: Piece[][];
  wishes: Record<PlayerId, Wish>;
  offers: Record<PlayerId, Kind[]>;
  picks: Record<PlayerId, Piece>;
  guesses: Record<PlayerId, Guess>;
  /** Which of the three each player took for the target's wish. */
  guessed: Record<PlayerId, number>;
  lines: Record<PlayerId, number[]>;
  fallen: boolean;
  /** Points each player got for this tower. */
  earned: Record<PlayerId, number>;
}

export interface WishResult {
  id: PlayerId;
  wish: Wish;
  met: boolean;
  /** Who named this wish rightly. */
  guessedBy: PlayerId[];
  points: number;
}

export interface ScreenGame {
  stage: Stage;
  tower: number;
  towers: number;
  floor: number;
  language: Language;
  site: string;
  floors: Piece[][];
  limit: number;
  fallen: boolean;
  participants: PlayerId[];
  /** Who has picked, or guessed. Never what. */
  done: PlayerId[];
  /** Only once the tower is finished or down. */
  results: WishResult[] | null;
}

export interface PlayerGame {
  stage: Stage;
  tower: number;
  floor: number;
  language: Language;
  waiting: boolean;
  floors: Piece[][];
  limit: number;
  fallen: boolean;
  wish: Wish | null;
  /** What this player chooses from on this floor. */
  offers: Kind[];
  placed: Piece | null;
  /** What this player could say, while everyone talks. */
  lines: Record<Language, string>[];
  /** Whose wish this player is to guess, and from which. */
  target: string;
  choices: Wish[];
  guessed: number | null;
  /** Only once the tower is finished or down. */
  result: { met: boolean; right: boolean; points: number } | null;
}

export function createTower(
  sites: readonly Site[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });
  /** Sites given out since the app started, so that a second game gives others. */
  const seen = new Set<string>();

  const offersFor = (participants: readonly PlayerId[], random: () => number) =>
    Object.fromEntries(participants.map((id) => [id, shuffle(KINDS, random).slice(0, OFFERS)]));

  function newTower(context: GameContext, tower: number, previous: State): GameStep<State> {
    const random = seeded(context.random);
    const participants = context.players.map((player) => player.id);
    let fresh = sites.filter((site) => !previous.used.includes(site.en));
    if (fresh.length === 0) fresh = [...sites];
    const site = fresh[Math.floor(random() * fresh.length)]!;
    seen.add(site.en);
    const wishes = shuffle(allWishes(participants.length), random);
    // Each guesses the next one round a shuffled ring, so that every wish is guessed at once.
    const ring = shuffle(participants, random);
    const spare = wishes.slice(participants.length);
    const held = Object.fromEntries(participants.map((id, i) => [id, wishes[i]!]));
    const guesses = Object.fromEntries(
      ring.map((id, i) => {
        const target = ring[(i + 1) % ring.length]!;
        const decoys = shuffle(spare, random).slice(0, OFFERS - 1);
        return [id, { target, wishes: shuffle([held[target]!, ...decoys], random) }];
      }),
    );
    return {
      state: {
        ...previous,
        stage: 'wish',
        tower,
        floor: 1,
        site: site[previous.language],
        used: [...previous.used, site.en],
        participants,
        limit: limitFor(participants.length),
        floors: [],
        wishes: held,
        offers: offersFor(participants, random),
        picks: {},
        guesses,
        guessed: {},
        lines: dealIdeas(
          [...LINES.en.keys()],
          context.players.filter((player) => !player.bot).map((player) => player.id),
          [],
          context.random,
        ),
        fallen: false,
        earned: {},
      },
      effects: [timer(WISH_MS)],
    };
  }

  const to = (state: State, stage: Stage, durationMs: number): GameStep<State> => ({
    state: { ...state, stage },
    effects: [timer(durationMs)],
  });

  function drop(state: State, context: GameContext): GameStep<State> {
    const pieces = shuffle(Object.values(state.picks), seeded(context.random));
    const floors = [...state.floors, pieces];
    const fallen = Math.abs(lean(floors)) > state.limit;
    return to({ ...state, floors, fallen }, 'drop', DROP_MS);
  }

  function result(state: State, context: GameContext): GameStep<State> {
    const present = new Set(context.players.map((player) => player.id));
    const earned: Record<PlayerId, number> = {};
    const effects: Effect[] = [];
    for (const { id, points } of results(state)) {
      if (points === 0 || !present.has(id)) continue;
      earned[id] = points;
      effects.push({ type: 'award', playerId: id, points });
    }
    return {
      state: { ...state, stage: 'result', earned },
      effects: [...effects, timer(RESULT_MS)],
    };
  }

  const guessedRight = (state: State, id: PlayerId): boolean => {
    const guess = state.guesses[id];
    const choice = state.guessed[id];
    if (!guess || choice === undefined) return false;
    return same(guess.wishes[choice]!, state.wishes[guess.target]);
  };

  const same = (a: Wish, b: Wish | undefined) => JSON.stringify(a) === JSON.stringify(b);

  function results(state: State): WishResult[] {
    return state.participants.map((id) => {
      const wish = state.wishes[id]!;
      const done = met(wish, state.floors);
      const points = state.fallen
        ? 0
        : (done ? WISH_POINTS : 0) + (guessedRight(state, id) ? GUESS_POINTS : 0);
      const guessedBy = state.participants.filter(
        (other) => state.guesses[other]?.target === id && guessedRight(state, other),
      );
      return { id, wish, met: done, guessedBy, points };
    });
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'wish':
        return to(state, 'pick', PICK_MS);
      case 'pick':
        return drop(state, context);
      case 'drop': {
        if (state.fallen || state.floor >= FLOORS) return result(state, context);
        // The talking comes before the last floor.
        if (state.floor === FLOORS - 1) return to(state, 'talk', TALK_MS);
        return floorUp(state, context);
      }
      case 'talk':
        return to(state, 'guess', GUESS_MS);
      case 'guess':
        return floorUp(state, context);
      case 'result':
        return state.tower < state.towers
          ? newTower(context, state.tower + 1, state)
          : { state, effects: [{ type: 'finish' }] };
    }
  }

  function floorUp(state: State, context: GameContext): GameStep<State> {
    return to(
      {
        ...state,
        floor: state.floor + 1,
        offers: offersFor(state.participants, seeded(context.random)),
        picks: {},
      },
      'pick',
      PICK_MS,
    );
  }

  /** Moves on early once every connected player in the tower has acted. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused || (state.stage !== 'pick' && state.stage !== 'guess')) return null;
    const present = context.players.filter(
      (player) => player.connected && state.participants.includes(player.id),
    );
    const acted: Record<PlayerId, unknown> = state.stage === 'pick' ? state.picks : state.guessed;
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
      wishes: keep(state.wishes),
      offers: keep(state.offers),
      picks: keep(state.picks),
      guesses: keep(state.guesses),
      guessed: keep(state.guessed),
      lines: keep(state.lines),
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
    if (context.paused || command.tower !== state.tower || command.floor !== state.floor) {
      return ignored;
    }
    if (!state.participants.includes(playerId)) return ignored;

    let changed: State;
    if (command.kind === 'place') {
      const kind = state.offers[playerId]?.[command.offer];
      if (state.stage !== 'pick' || state.picks[playerId] || !kind) return ignored;
      changed = { ...state, picks: { ...state.picks, [playerId]: { kind, side: command.side } } };
    } else {
      if (state.stage !== 'guess' || state.guessed[playerId] !== undefined) return ignored;
      if (!state.guesses[playerId]?.wishes[command.wish]) return ignored;
      changed = { ...state, guessed: { ...state.guessed, [playerId]: command.wish } };
    }
    return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
  }

  /** What a bot would add: what helps its wish, but not what brings the tower down. */
  function botPlace(state: State, botId: PlayerId, context: GameContext): Command {
    const random = seeded(context.random);
    const wish = state.wishes[botId]!;
    const now = lean(state.floors);
    const options = state.offers[botId]!.flatMap((kind, offer) =>
      SIDES.map((side) => {
        const after = now + (side === 'right' ? 1 : -1) * WEIGHTS[kind];
        let worth = -(Math.abs(after) / state.limit) * 3 + random() * 2;
        const wants = 'kind' in wish && wish.kind === kind;
        if (wish.type === 'side' && wants && wish.side === side) worth += 2;
        if (wish.type === 'total' && wants) worth += 2;
        if (wish.type === 'top' && wants && state.floor === FLOORS) worth += 4;
        if (wish.type === 'heavy' && side === wish.side && Math.abs(after) < state.limit / 2) {
          worth += 1.5;
        }
        if (wish.type === 'level' && Math.abs(after) < Math.abs(now)) worth += 2;
        return { offer, side, worth };
      }),
    );
    const best = options.reduce((a, b) => (b.worth > a.worth ? b : a));
    const { tower, floor } = state;
    return { kind: 'place', tower, floor, offer: best.offer, side: best.side };
  }

  return {
    id: 'it-was-straight-a-minute-ago',
    length: { choices: [1, 2, 3], standard: 2 },
    introSteps: ['build', 'lean', 'wish', 'guess'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, tower, floor, offer, side, wish } = data as Record<string, unknown>;
      if (typeof tower !== 'number' || typeof floor !== 'number') return null;
      if (kind === 'guess' && typeof wish === 'number') return { kind, tower, floor, wish };
      const named = SIDES.find((each) => each === side);
      if (kind !== 'place' || typeof offer !== 'number' || !named) return null;
      return { kind, tower, floor, offer, side: named };
    },

    start(context) {
      const empty: State = {
        stage: 'wish',
        tower: 0,
        towers: context.rounds,
        floor: 1,
        language: context.language,
        site: '',
        used: [...seen],
        participants: [],
        limit: 0,
        floors: [],
        wishes: {},
        offers: {},
        picks: {},
        guesses: {},
        guessed: {},
        lines: {},
        fallen: false,
        earned: {},
      };
      return newTower(context, 1, empty);
    },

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

    nobodyBusy: (state) => state.stage === 'drop' || state.stage === 'result',

    botMove(state, botId, context) {
      if (!state.participants.includes(botId)) return [];
      if (state.stage === 'pick' && !state.picks[botId]) return [botPlace(state, botId, context)];
      const guess = state.guesses[botId];
      if (state.stage !== 'guess' || state.guessed[botId] !== undefined || !guess) return [];
      const wish = Math.floor(context.random() * guess.wishes.length);
      return [{ kind: 'guess', tower: state.tower, floor: state.floor, wish }];
    },

    screenView(state) {
      const acted = state.stage === 'pick' ? state.picks : state.stage === 'guess' && state.guessed;
      return {
        stage: state.stage,
        tower: state.tower,
        towers: state.towers,
        floor: state.floor,
        language: state.language,
        site: state.site,
        floors: state.floors,
        limit: state.limit,
        fallen: state.fallen,
        participants: state.participants,
        done: acted ? Object.keys(acted) : [],
        results: state.stage === 'result' ? results(state) : null,
      };
    },

    playerView(state, playerId, context) {
      const guess = state.guesses[playerId];
      const over = state.stage === 'result';
      const mine = over ? results(state).find((each) => each.id === playerId) : undefined;
      return {
        stage: state.stage,
        tower: state.tower,
        floor: state.floor,
        language: state.language,
        waiting: !state.participants.includes(playerId),
        floors: state.floors,
        limit: state.limit,
        fallen: state.fallen,
        wish: state.wishes[playerId] ?? null,
        offers: state.offers[playerId] ?? [],
        placed: state.picks[playerId] ?? null,
        lines: (state.lines[playerId] ?? []).map((i) => ({
          en: LINES.en[i]!,
          de: LINES.de[i]!,
          'pt-BR': LINES['pt-BR'][i]!,
        })),
        target: context.players.find((player) => player.id === guess?.target)?.name ?? '',
        choices: guess?.wishes ?? [],
        guessed: state.guessed[playerId] ?? null,
        result: mine
          ? { met: mine.met, right: guessedRight(state, playerId), points: mine.points }
          : null,
      };
    },
  };
}
