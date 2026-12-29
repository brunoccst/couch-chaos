/** I Saw Everything: watch a parade, then work out what you saw, with a witness who may lie. */
import {
  dealIdeas,
  seeded,
  shuffle,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type Language,
  type PlayerId,
} from '@couch-chaos/core';
import LINES from '../../../../content/i-saw-everything/lines.json' with { type: 'json' };
import { GOOSE, WALKERS, type Content, type Item, type Kind } from './content.ts';

export { GOOSE, KINDS, parseContent, WALKERS } from './content.ts';
export type { Content, Item, Kind } from './content.ts';

export const READY_MS = 4000;
export const PARADE_MS = 12_000;
export const TESTIFY_MS = 15_000;
export const ANSWER_MS = 20_000;
export const REVEAL_MS = 7000;
export const CORRECT_POINTS = 100;
/** The witness's share, if everyone else gets it wrong. */
export const WITNESS_POINTS = 200;
export const QUESTIONS = 3;
const ANSWERS = 4;
/** How often a bot remembers the parade, and how often a bot on the stand tells the truth. */
export const BOT_MEMORY = 0.6;
export const BOT_HONESTY = 0.5;

export interface Walker {
  figure: string;
  hat: string;
  object: string;
}

/** What a question asks about, and what its answers are. */
export const ASKS = {
  hat: { about: 'figures', answers: 'hats' },
  object: { about: 'figures', answers: 'objects' },
  wearer: { about: 'hats', answers: 'figures' },
  carrier: { about: 'objects', answers: 'figures' },
  behind: { about: 'figures', answers: 'figures' },
} as const satisfies Record<string, { about: Kind; answers: Kind }>;
export type Ask = keyof typeof ASKS;

export interface Question {
  ask: Ask;
  about: string;
  /** Ids, shuffled. */
  answers: string[];
  truth: string;
  /** Where in the parade the walker in question marched. */
  walker: number;
}

export type Stage = 'ready' | 'parade' | 'testify' | 'answer' | 'reveal';

/** `turn` numbers the questions, so that a late command does not count in the next one. */
export type Command = { turn: number } & (
  { kind: 'claim'; answer: string } | { kind: 'pick'; answer: string }
);

export interface State {
  stage: Stage;
  round: number;
  /** Which question of the round, from 0. */
  question: number;
  /** Counts questions over the whole game. */
  turn: number;
  language: Language;
  participants: PlayerId[];
  /** The order in which players are witness. */
  order: PlayerId[];
  witness: PlayerId | null;
  parade: Walker[];
  questions: Question[];
  claim: string | null;
  /** What the witness could say to be believed. */
  lines: string[];
  picks: Record<PlayerId, string>;
  /** What the witness got for this question. */
  witnessPoints: number;
}

export interface Answer {
  id: string;
  name: string;
}

export interface Asked {
  ask: Ask;
  /** The name of what the question is about. */
  about: string;
}

export interface ScreenGame {
  stage: Stage;
  round: number;
  rounds: number;
  language: Language;
  /** Only while it passes. */
  parade: Walker[];
  number: number;
  questions: number;
  question: Asked | null;
  answers: Answer[];
  witness: PlayerId | null;
  claim: string | null;
  done: PlayerId[];
  participants: PlayerId[];
  /** Null until the reveal. */
  result: {
    truth: string;
    walker: Walker;
    picks: Record<PlayerId, string>;
    witnessPoints: number;
  } | null;
}

export interface PlayerGame {
  stage: Stage;
  turn: number;
  language: Language;
  waiting: boolean;
  witness: boolean;
  witnessName: string;
  question: Asked | null;
  answers: Answer[];
  /** Only the witness is told before the reveal. */
  truth: string | null;
  claim: string | null;
  /** Only the witness, while there is something to argue for. */
  lines: string[];
  pick: string | null;
}

export function createParade(content: Content): GameModule<State, Command, ScreenGame, PlayerGame> {
  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });

  function march(random: () => number): Walker[] {
    const some = (kind: Kind) =>
      shuffle(
        content[kind].map((item) => item.id),
        random,
      );
    const others = some('figures')
      .filter((id) => id !== GOOSE)
      .slice(0, WALKERS - 1);
    const figures = shuffle([GOOSE, ...others], random);
    const hats = some('hats');
    const objects = some('objects');
    return figures.map((figure, i) => ({ figure, hat: hats[i]!, object: objects[i]! }));
  }

  /** Three questions of different sorts, about different walkers. */
  function ask(parade: Walker[], random: () => number): Question[] {
    const asks = shuffle(Object.keys(ASKS) as Ask[], random).slice(0, QUESTIONS);
    const places = shuffle(
      parade.map((_, i) => i),
      random,
    );
    return asks.map((sort) => {
      // Somebody has to march behind the one asked about.
      const at = places.findIndex((i) => sort !== 'behind' || i < parade.length - 1);
      const walker = places.splice(at, 1)[0]!;
      const one = parade[walker]!;
      const field = { figures: 'figure', hats: 'hat', objects: 'object' } as const;
      const about = one[field[ASKS[sort].about]];
      const kind = ASKS[sort].answers;
      const truth = sort === 'behind' ? parade[walker + 1]!.figure : one[field[kind]];
      // Wrong answers that were in the parade are harder to rule out.
      const seen = shuffle(
        parade.map((other) => other[field[kind]]),
        random,
      );
      const wrong = seen
        .filter((id) => id !== truth && !(sort === 'behind' && id === one.figure))
        .slice(0, ANSWERS - 1);
      return {
        ask: sort,
        about,
        truth,
        answers: shuffle([truth, ...wrong], random),
        walker,
      };
    });
  }

  function newRound(state: State, context: GameContext, round: number): GameStep<State> {
    const random = seeded(context.random);
    const parade = march(random);
    return {
      state: {
        ...state,
        stage: 'ready',
        round,
        question: 0,
        participants: context.players.map((player) => player.id),
        parade,
        questions: ask(parade, random),
        witness: null,
        claim: null,
        picks: {},
      },
      effects: [timer(READY_MS)],
    };
  }

  /** The next connected player in turn takes the stand. */
  function testify(state: State, context: GameContext, question: number): GameStep<State> {
    const here = new Set(
      context.players
        .filter((player) => player.connected && state.participants.includes(player.id))
        .map((player) => player.id),
    );
    const order = [...state.order, ...state.participants.filter((id) => !state.order.includes(id))];
    const witness = order.find((id) => here.has(id)) ?? null;
    return {
      state: {
        ...state,
        stage: 'testify',
        question,
        turn: state.turn + 1,
        // To the back of the queue.
        order: witness ? [...order.filter((id) => id !== witness), witness] : order,
        witness,
        claim: null,
        // A bot does not talk.
        lines: context.players.some((player) => player.id === witness && !player.bot)
          ? dealIdeas(LINES[state.language], [witness!], [], context.random)[witness!]!
          : [],
        picks: {},
        witnessPoints: 0,
      },
      effects: [timer(TESTIFY_MS)],
    };
  }

  const jury = (state: State, context: GameContext) =>
    context.players.filter(
      (player) => state.participants.includes(player.id) && player.id !== state.witness,
    );

  function reveal(state: State, context: GameContext): GameStep<State> {
    const { truth } = state.questions[state.question]!;
    const picked = jury(state, context).flatMap((player) => {
      const pick = state.picks[player.id];
      return pick === undefined ? [] : [{ id: player.id, right: pick === truth }];
    });
    const wrong = picked.filter((pick) => !pick.right).length;
    const witnessPoints =
      state.witness === null || picked.length === 0
        ? 0
        : Math.round((WITNESS_POINTS * wrong) / picked.length);
    const effects: Effect[] = picked
      .filter((pick) => pick.right)
      .map((pick) => ({ type: 'award', playerId: pick.id, points: CORRECT_POINTS }));
    if (witnessPoints > 0) {
      effects.push({ type: 'award', playerId: state.witness!, points: witnessPoints });
    }
    return {
      state: { ...state, stage: 'reveal', witnessPoints },
      effects: [...effects, timer(REVEAL_MS)],
    };
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'ready':
        return { state: { ...state, stage: 'parade' }, effects: [timer(PARADE_MS)] };
      case 'parade':
        return testify(state, context, 0);
      case 'testify':
        return { state: { ...state, stage: 'answer' }, effects: [timer(ANSWER_MS)] };
      case 'answer':
        return reveal(state, context);
      case 'reveal':
        if (state.question + 1 < state.questions.length) {
          return testify(state, context, state.question + 1);
        }
        if (state.round < context.rounds) return newRound(state, context, state.round + 1);
        return { state, effects: [{ type: 'finish' }] };
    }
  }

  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused || state.stage !== 'answer') return null;
    const present = jury(state, context).filter((player) => player.connected);
    return present.length > 0 && present.every((player) => state.picks[player.id] !== undefined)
      ? reveal(state, context)
      : null;
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (context.paused || command.turn !== state.turn) return ignored;
    if (!state.participants.includes(playerId)) return ignored;
    if (!state.questions[state.question]?.answers.includes(command.answer)) return ignored;
    const witness = playerId === state.witness;

    if (command.kind === 'claim') {
      if (state.stage !== 'testify' || !witness) return ignored;
      return next({ ...state, claim: command.answer }, context);
    }
    if (state.stage !== 'answer' || witness || state.picks[playerId] !== undefined) return ignored;
    const changed = { ...state, picks: { ...state.picks, [playerId]: command.answer } };
    return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
  }

  const name = (kind: Kind, id: string, language: Language) =>
    content[kind].find((item: Item) => item.id === id)?.[language] ?? id;

  /** The question and its answers, in the game's language. */
  function words(state: State): { question: Asked | null; answers: Answer[] } {
    if (state.stage === 'ready' || state.stage === 'parade') {
      return { question: null, answers: [] };
    }
    const { ask: sort, about, answers } = state.questions[state.question]!;
    return {
      question: { ask: sort, about: name(ASKS[sort].about, about, state.language) },
      answers: answers.map((id) => ({
        id,
        name: name(ASKS[sort].answers, id, state.language),
      })),
    };
  }

  return {
    id: 'i-saw-everything',
    // Parades, three questions each.
    length: { choices: [2, 3, 4], standard: 3 },
    introSteps: ['watch', 'witness', 'answer', 'score'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, turn, answer } = data as Record<string, unknown>;
      if (typeof turn !== 'number' || typeof answer !== 'string') return null;
      return kind === 'claim' || kind === 'pick' ? { kind, turn, answer } : null;
    },

    start(context) {
      const empty: State = {
        stage: 'ready',
        round: 1,
        question: 0,
        turn: 0,
        language: context.language,
        participants: [],
        order: shuffle(
          context.players.map((player) => player.id),
          context.random,
        ),
        witness: null,
        parade: [],
        questions: [],
        claim: null,
        lines: [],
        picks: {},
        witnessPoints: 0,
      };
      return newRound(empty, context, 1);
    },

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const there = new Set(context.players.map((player) => player.id));
          const changed: State = {
            ...state,
            participants: state.participants.filter((id) => there.has(id)),
            order: state.order.filter((id) => there.has(id)),
            witness: state.witness !== null && there.has(state.witness) ? state.witness : null,
            picks: Object.fromEntries(Object.entries(state.picks).filter(([id]) => there.has(id))),
          };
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
      const witness = botId === state.witness;
      const kind =
        state.stage === 'testify' && witness
          ? 'claim'
          : state.stage === 'answer' && !witness && state.picks[botId] === undefined
            ? 'pick'
            : null;
      if (kind === null) return [];
      // A bot has no eyes, so its memory is a matter of luck: right, or one of the others.
      const { truth, answers } = state.questions[state.question]!;
      const right = context.random() < (kind === 'claim' ? BOT_HONESTY : BOT_MEMORY);
      const wrong = answers.filter((id) => id !== truth);
      const answer = right ? truth : wrong[Math.floor(context.random() * wrong.length)]!;
      return [{ kind, turn: state.turn, answer }];
    },

    screenView(state, context) {
      const done = state.stage === 'reveal';
      const asked = state.questions[state.question];
      return {
        stage: state.stage,
        round: state.round,
        rounds: context.rounds,
        language: state.language,
        parade: state.stage === 'parade' ? state.parade : [],
        number: state.question + 1,
        questions: state.questions.length,
        ...words(state),
        witness: state.witness,
        claim: state.claim,
        done: state.stage === 'answer' ? Object.keys(state.picks) : [],
        participants: [...state.participants],
        result:
          done && asked
            ? {
                truth: asked.truth,
                walker: state.parade[asked.walker]!,
                picks: state.picks,
                witnessPoints: state.witnessPoints,
              }
            : null,
      };
    },

    playerView(state, playerId, context) {
      const witness = state.witness === playerId;
      const asked = state.questions[state.question];
      const open = state.stage === 'testify' || state.stage === 'answer';
      return {
        stage: state.stage,
        turn: state.turn,
        language: state.language,
        waiting: !state.participants.includes(playerId),
        witness,
        witnessName: context.players.find((player) => player.id === state.witness)?.name ?? '',
        ...words(state),
        truth: (witness && open) || state.stage === 'reveal' ? (asked?.truth ?? null) : null,
        claim: state.claim,
        lines:
          playerId === state.witness && (state.stage === 'testify' || state.stage === 'answer')
            ? state.lines
            : [],
        pick: state.picks[playerId] ?? null,
      };
    },
  };
}
