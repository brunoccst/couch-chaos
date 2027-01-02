/**
 * Have You Seen This Monster?: everyone but one player gets a look at a missing monster, each
 * draws one part of it from memory, and the one who never saw it picks it out of a line-up.
 * All of them win, or none.
 */
import {
  isDrawingText,
  MAX_PART_LENGTH,
  seeded,
  shuffle,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type Language,
  type PlayerId,
} from '@couch-chaos/core';
import { MOST_MONSTERS, type Name } from './content.ts';
import {
  PARTS,
  shape,
  unlikeness,
  VARIANTS,
  outlines,
  type Drawings,
  type Monster,
  type Part,
} from './monster.ts';

export * from './content.ts';
export * from './monster.ts';

export const READY_MS = 5000;
export const LOOK_MS = 5000;
export const DRAW_MS = 45_000;
/** With so few players that someone draws two parts. */
export const LONG_DRAW_MS = 75_000;
export const GUESS_MS = 40_000;
export const REVEAL_MS = 9000;
export const TOGETHER_MS = 12_000;
/** For everyone, when the monster is found. */
export const FOUND_POINTS = 100;
/** How many monsters are in the line-up. */
export const SUSPECTS = 6;
export const MAX_PART_DRAWING = 8000;
/** How often a bot remembers a part, and how often a bot goes by what it sees in the line-up. */
export const BOT_MEMORY = 0.8;
export const BOT_EYES = 0.85;
/** As a length, looks for one monster for each player. */
export const AUTO = 0;

export type Stage = 'ready' | 'look' | 'draw' | 'guess' | 'reveal' | 'together';

/** `turn` numbers the monsters, so that a late command does not count for the next one. */
export type Command = { turn: number } &
  /** More of a part's drawing, which starts at character `from` of the whole. */
  (
    | { kind: 'part'; part: Part; from: number; text: string }
    | { kind: 'done'; part: Part }
    /** Which of the line-up, from 0. */
    | { kind: 'pick'; suspect: number }
  );

/** One search that is over, for the end. */
export interface Case {
  name: string;
  monster: Monster;
  parts: Part[];
  drawings: Drawings;
  found: boolean;
}

export interface State {
  stage: Stage;
  /** Counts the monsters, from 1. */
  turn: number;
  total: number;
  language: Language;
  participants: PlayerId[];
  /** The order in which players search. */
  order: PlayerId[];
  finder: PlayerId | null;
  /** Who draws which parts. */
  jobs: Record<PlayerId, Part[]>;
  parts: Part[];
  /** The one that is missing, and what it is called. */
  monster: Monster;
  name: string;
  used: string[];
  drawings: Drawings;
  done: Part[];
  /** Tells a phone which of its saved drawings belongs to this monster. */
  sheet: string;
  /** The line-up, and where in it the missing one stands. */
  suspects: Monster[];
  truth: number;
  pick: number | null;
  /** What each bot takes to have seen. */
  memory: Record<PlayerId, Monster>;
  cases: Case[];
}

export interface ScreenGame {
  stage: Stage;
  turn: number;
  total: number;
  language: Language;
  name: string;
  finder: PlayerId | null;
  artists: PlayerId[];
  jobs: Record<PlayerId, Part[]>;
  parts: Part[];
  /** Artists who have drawn all of theirs. */
  done: PlayerId[];
  /** The drawings, once the searching starts. */
  drawings: Drawings;
  suspects: Monster[];
  /** Only once it is over. */
  result: { truth: number; pick: number | null; found: boolean } | null;
  /** Every search of the game, at the end. */
  cases: Case[];
}

export interface PlayerGame {
  stage: Stage;
  turn: number;
  language: Language;
  name: string;
  waiting: boolean;
  finder: boolean;
  finderName: string;
  /** Only an artist, only while looking. */
  monster: Monster | null;
  parts: Part[];
  /** The parts this artist draws. */
  jobs: Part[];
  /** The one to draw now, or null. */
  part: Part | null;
  sheet: string;
  /** This part's drawing as far as the host has it. */
  drawing: string;
  /** Starting shapes for this part. */
  outlines: string[];
  /** Only the finder, with the line-up to choose from. */
  drawings: Drawings;
  suspects: Monster[];
  result: { truth: number; pick: number | null; found: boolean } | null;
}

export function createMonster(
  names: readonly Name[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });
  /** Names given out since the app started, so that a second game gives others. */
  const asked = new Set<string>();

  /** The real one and others that differ from it in one or two parts, shuffled. */
  function lineUp(monster: Monster, parts: Part[], random: () => number) {
    const suspects: Monster[] = [monster];
    const order = shuffle(parts, random);
    const other = (part: Part, now: number) =>
      (now + 1 + Math.floor(random() * (VARIANTS - 1))) % VARIANTS;
    for (let i = 0; suspects.length < SUSPECTS; i += 1) {
      const decoy = { ...monster };
      // Every part is wrong in one of them, so every drawing counts.
      const first = order[i % order.length]!;
      decoy[first] = other(first, decoy[first]!);
      if (random() < 0.4 || order.length > SUSPECTS - 1) {
        const second = order[(i + SUSPECTS - 1) % order.length]!;
        if (second !== first) decoy[second] = other(second, decoy[second]!);
      }
      const same = suspects.some((each) => parts.every((part) => each[part] === decoy[part]));
      if (!same) suspects.push(decoy);
    }
    const mixed = shuffle(suspects, random);
    return { suspects: mixed, truth: mixed.indexOf(monster) };
  }

  /** The next connected player in turn searches, and the others get a part each or more. */
  function search(state: State, context: GameContext): GameStep<State> {
    const random = seeded(context.random);
    const participants = context.players.map((player) => player.id);
    const here = new Set(
      context.players.filter((player) => player.connected).map((player) => player.id),
    );
    const order = [...state.order, ...participants.filter((id) => !state.order.includes(id))];
    // Bots search only when no person is left to do it.
    const person = context.players.filter((player) => !player.bot && here.has(player.id));
    const turn = state.turn + 1;
    const finder = order.find((id) => here.has(id)) ?? null;
    const artists = shuffle(
      participants.filter((id) => id !== finder),
      random,
    );
    const count = Math.min(PARTS.length, Math.max(4, artists.length));
    const parts = PARTS.slice(0, count);
    const jobs: Record<PlayerId, Part[]> = Object.fromEntries(artists.map((id) => [id, []]));
    // People first, so that with few artists they are the ones with more to draw.
    const hands = [...artists].sort(
      (a, b) =>
        Number(person.some((player) => player.id === b)) -
        Number(person.some((player) => player.id === a)),
    );
    for (const [i, part] of parts.entries()) {
      if (hands.length > 0) jobs[hands[i % hands.length]!]!.push(part);
    }
    const monster: Monster = Object.fromEntries(
      parts.map((part) => [part, Math.floor(random() * VARIANTS)]),
    );
    let fresh = names.filter((name) => !state.used.includes(name.en));
    if (fresh.length === 0) fresh = [...names];
    const name = fresh[Math.floor(random() * fresh.length)]!;
    asked.add(name.en);
    const memory: State['memory'] = {};
    for (const player of context.players) {
      if (!player.bot) continue;
      memory[player.id] = Object.fromEntries(
        (jobs[player.id] ?? []).map((part) => [
          part,
          random() < BOT_MEMORY ? monster[part]! : Math.floor(random() * VARIANTS),
        ]),
      );
    }
    return {
      state: {
        ...state,
        stage: 'ready',
        turn,
        participants,
        // To the back of the queue.
        order: finder ? [...order.filter((id) => id !== finder), finder] : order,
        finder,
        jobs,
        parts,
        monster,
        name: name[state.language],
        used: [...state.used, name.en],
        drawings: {},
        done: [],
        sheet: `${turn}-${Math.floor(random() * 1e9)}`,
        ...lineUp(monster, parts, random),
        pick: null,
        memory,
      },
      effects: [timer(READY_MS)],
    };
  }

  const found = (state: State) => state.pick === state.truth;

  function reveal(state: State, context: GameContext): GameStep<State> {
    const effects: Effect[] = found(state)
      ? context.players
          .filter((player) => state.participants.includes(player.id))
          .map((player) => ({ type: 'award', playerId: player.id, points: FOUND_POINTS }))
      : [];
    const { name, monster, parts, drawings } = state;
    return {
      state: {
        ...state,
        stage: 'reveal',
        cases: [...state.cases, { name, monster, parts, drawings, found: found(state) }],
      },
      effects: [...effects, timer(REVEAL_MS)],
    };
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'ready':
        return { state: { ...state, stage: 'look' }, effects: [timer(LOOK_MS)] };
      case 'look': {
        const long = Object.values(state.jobs).some((parts) => parts.length > 1);
        return {
          state: { ...state, stage: 'draw' },
          effects: [timer(long ? LONG_DRAW_MS : DRAW_MS)],
        };
      }
      case 'draw':
        return { state: { ...state, stage: 'guess' }, effects: [timer(GUESS_MS)] };
      case 'guess':
        return reveal(state, context);
      case 'reveal':
        if (state.turn < state.total) return search(state, context);
        return { state: { ...state, stage: 'together' }, effects: [timer(TOGETHER_MS)] };
      case 'together':
        return { state, effects: [{ type: 'finish' }] };
    }
  }

  function endDrawingIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused || state.stage !== 'draw') return null;
    // A disconnected artist is waited for until time runs out or the host skips.
    const left = Object.values(state.jobs)
      .flat()
      .filter((part) => !state.done.includes(part));
    return left.length === 0 ? next(state, context) : null;
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.turn !== state.turn || !state.participants.includes(playerId)) return ignored;

    if (command.kind === 'pick') {
      if (context.paused || state.stage !== 'guess' || playerId !== state.finder) return ignored;
      if (!state.suspects[command.suspect]) return ignored;
      return reveal({ ...state, pick: command.suspect }, context);
    }

    const { part } = command;
    if (state.stage !== 'draw' || !state.jobs[playerId]?.includes(part)) return ignored;
    if (state.done.includes(part)) return ignored;
    if (command.kind === 'done') {
      if (context.paused) return ignored;
      const changed = { ...state, done: [...state.done, part] };
      return endDrawingIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }
    const have = state.drawings[part] ?? '';
    // A gap means a piece was lost. The phone sends it again once it sees how much is here.
    if (command.from > have.length) return ignored;
    const drawing = have + command.text.slice(have.length - command.from);
    if (drawing.length > MAX_PART_DRAWING) return ignored;
    return {
      state: { ...state, drawings: { ...state.drawings, [part]: drawing } },
      effects: [],
      quiet: true,
    };
  }

  function dropRemoved(state: State, context: GameContext): GameStep<State> {
    const present = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => present.has(id))) return { state, effects: [] };
    const jobs = Object.fromEntries(Object.entries(state.jobs).filter(([id]) => present.has(id)));
    const changed: State = {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      order: state.order.filter((id) => present.has(id)),
      jobs,
    };
    // Without the searcher there is nothing left to do with this monster.
    const over = state.stage === 'reveal' || state.stage === 'together';
    if (state.finder !== null && !present.has(state.finder) && !over && !context.paused) {
      return search({ ...changed, turn: state.turn - 1 }, context);
    }
    return { state: changed, effects: [] };
  }

  /** The parts this player still has to draw. */
  const ahead = (state: State, playerId: PlayerId) =>
    (state.jobs[playerId] ?? []).filter((part) => !state.done.includes(part));

  const resultOf = (state: State) =>
    state.stage === 'reveal' ? { truth: state.truth, pick: state.pick, found: found(state) } : null;

  return {
    id: 'have-you-seen-this-monster',
    length: { choices: [AUTO, 3, 5, 7], standard: AUTO },
    introSteps: ['missing', 'look', 'draw', 'find'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, turn, part, from, text, suspect } = data as Record<string, unknown>;
      if (typeof turn !== 'number') return null;
      if (kind === 'pick') {
        return typeof suspect === 'number' && Number.isInteger(suspect)
          ? { kind, turn, suspect }
          : null;
      }
      const named = PARTS.find((each) => each === part);
      if (!named) return null;
      if (kind === 'done') return { kind, turn, part: named };
      const whole = typeof from === 'number' && Number.isInteger(from) && from >= 0;
      if (kind !== 'part' || !whole || typeof text !== 'string') return null;
      if (text.length > MAX_PART_LENGTH || !isDrawingText(text)) return null;
      return { kind, turn, part: named, from, text };
    },

    start(context) {
      const everyone = context.players.map((player) => player.id);
      const bots = new Set(context.players.filter((player) => player.bot).map(({ id }) => id));
      const random = seeded(context.random);
      const total =
        context.rounds === AUTO ? Math.min(MOST_MONSTERS, everyone.length) : context.rounds;
      return search(
        {
          stage: 'ready',
          turn: 0,
          total,
          language: context.language,
          participants: [],
          // People search before bots, since finding is the best part.
          order: shuffle(everyone, random).sort(
            (a, b) => Number(bots.has(a)) - Number(bots.has(b)),
          ),
          finder: null,
          jobs: {},
          parts: [],
          monster: {},
          name: '',
          used: [...asked],
          drawings: {},
          done: [],
          sheet: '',
          suspects: [],
          truth: 0,
          pick: null,
          memory: {},
          cases: [],
        },
        context,
      );
    },

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const changed = dropRemoved(state, context);
          if (changed.effects.length > 0) return changed;
          return endDrawingIfAllDone(changed.state, context) ?? changed;
        }
        case 'timeout':
        case 'skip':
          return next(state, context);
      }
    },

    nobodyBusy: (state) => state.stage === 'reveal' || state.stage === 'together',

    botMove(state, botId, context) {
      if (!state.participants.includes(botId)) return [];
      const { turn } = state;
      if (state.stage === 'draw') {
        const wobble = seeded(context.random);
        return ahead(state, botId).flatMap((part): Command[] => {
          const drawing = shape(part, state.memory[botId]?.[part] ?? 0, () => wobble() * 5 - 2.5);
          const commands: Command[] = [];
          const have = state.drawings[part]?.length ?? 0;
          for (let from = have; from < drawing.length; from += MAX_PART_LENGTH) {
            const text = drawing.slice(from, from + MAX_PART_LENGTH);
            commands.push({ kind: 'part', turn, part, from, text });
          }
          return [...commands, { kind: 'done', turn, part }];
        });
      }
      if (state.stage !== 'guess' || botId !== state.finder) return [];
      // It holds the drawings against each of the line-up, as far as it can see.
      const scores = state.suspects.map((suspect) => unlikeness(state.drawings, suspect));
      const suspect =
        context.random() < BOT_EYES
          ? scores.indexOf(Math.min(...scores))
          : Math.floor(context.random() * scores.length);
      return [{ kind: 'pick', turn, suspect }];
    },

    screenView(state, context) {
      const over = state.stage === 'reveal' || state.stage === 'together';
      const shown = state.stage === 'guess' || over;
      const artists = Object.keys(state.jobs).filter((id) =>
        context.players.some((player) => player.id === id),
      );
      return {
        stage: state.stage,
        turn: state.turn,
        total: state.total,
        language: state.language,
        name: state.name,
        finder: state.finder,
        artists,
        jobs: state.jobs,
        parts: state.parts,
        done: artists.filter((id) => ahead(state, id).length === 0),
        drawings: shown ? state.drawings : {},
        suspects: shown ? state.suspects : [],
        result: resultOf(state),
        cases: state.stage === 'together' ? state.cases : [],
      };
    },

    playerView(state, playerId, context) {
      const finder = state.finder === playerId;
      const jobs = state.jobs[playerId] ?? [];
      const part = state.stage === 'draw' ? (ahead(state, playerId)[0] ?? null) : null;
      const searching = finder && (state.stage === 'guess' || state.stage === 'reveal');
      return {
        stage: state.stage,
        turn: state.turn,
        language: state.language,
        name: state.name,
        waiting: !state.participants.includes(playerId),
        finder,
        finderName: context.players.find((player) => player.id === state.finder)?.name ?? '',
        monster: state.stage === 'look' && jobs.length > 0 ? state.monster : null,
        parts: state.parts,
        jobs,
        part,
        sheet: part ? `${state.sheet}-${part}` : '',
        drawing: part ? (state.drawings[part] ?? '') : '',
        outlines: part ? outlines(part) : [],
        drawings: searching ? state.drawings : {},
        suspects: searching ? state.suspects : [],
        result: resultOf(state),
      };
    },
  };
}
