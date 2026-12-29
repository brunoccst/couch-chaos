/** That Wasn’t Me: answer a personal question in a friend's voice, then guess who wrote what. */
import {
  answerText,
  BOT_NAMES,
  cleanText,
  dealIdeas,
  nearlySame,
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
import { MAX_ANSWER_LENGTH, type Question } from './questions.ts';

export { MAX_ANSWER_LENGTH, parseQuestions } from './questions.ts';
export type { Question, QuestionText } from './questions.ts';

export const WRITE_MS = 60_000;
export const MATCH_MS = 60_000;
export const REVEAL_START_MS = 3000;
export const REVEAL_STEP_MS = 4500;
/** How long the finished results stay before the next question. */
export const RESULTS_MS = 7000;
export const POINTS = 100;
/** Up to this many players, the game adds an answer of its own. */
export const SMALL_GROUP = 4;
/** What is picked for an answer that the picker thinks the game made up. */
export const GAME = 'game';

export type Stage = 'write' | 'match' | 'reveal';

/** `question` stops a command that arrives late from counting in the next one. */
export type Command = { question: number } & (
  | { kind: 'draft'; text: string }
  | { kind: 'answer'; text: string }
  | { kind: 'match'; answerId: string; who: string }
  | { kind: 'done' }
);

export interface Answer {
  id: string;
  text: string;
  /** Null for the game's own. */
  author: PlayerId | null;
}

export interface State {
  stage: Stage;
  question: number;
  /** Questions and answers stay in this language for the whole game. */
  language: Language;
  /** Who was there when the question started. Later joiners wait. */
  participants: PlayerId[];
  current: Question;
  usedIds: string[];
  /** Whom each writer is to sound like. Everyone is somebody's target. */
  frames: Record<PlayerId, PlayerId>;
  /** Each player's own ready-made answers. */
  ideas: Record<PlayerId, string[]>;
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  answers: Answer[];
  /** For each picker, who they think wrote each answer. */
  matches: Record<PlayerId, Record<string, string>>;
  locked: Record<PlayerId, true>;
  revealStep: number;
  earned: Record<PlayerId, number>;
}

export interface Verdict {
  /** Null for the game's own answer. */
  author: PlayerId | null;
  framed: PlayerId | null;
  /** Who guessed right. */
  correct: PlayerId[];
  /** Who blamed the framed friend. */
  blamed: PlayerId[];
}

export interface ScreenGame {
  stage: Stage;
  question: number;
  questions: number;
  language: Language;
  text: string;
  participants: PlayerId[];
  /** Who has written, or finished matching. */
  done: PlayerId[];
  /** True if one of the answers is the game's own. */
  fake: boolean;
  cards: { id: string; text: string; result: Verdict | null }[];
  reveal: { step: number; totalSteps: number };
}

export interface PlayerGame {
  stage: Stage;
  question: number;
  questions: number;
  language: Language;
  waiting: boolean;
  text: string;
  /** The friend to sound like. A bot comes with the number of its character. */
  frame: { id: PlayerId; name: string; character: number | null } | null;
  answer: string | null;
  /** Ready-made answers, while this player still has to write. */
  ideas: string[];
  /** The other players in this question, to pick from. */
  others: { id: PlayerId; name: string }[];
  fake: boolean;
  cards: { id: string; text: string; own: boolean }[];
  matches: Record<string, string>;
  locked: boolean;
  points: number | null;
}

/** Everyone frames the next one in a shuffled circle, so nobody frames themselves. */
export function framesFor(
  players: readonly PlayerId[],
  random: () => number,
): Record<PlayerId, PlayerId> {
  const circle = shuffle(players, random);
  if (circle.length < 2) return {};
  return Object.fromEntries(circle.map((id, i) => [id, circle[(i + 1) % circle.length]!]));
}

/** What one answer's reveal shows. */
export function verdict(state: State, answer: Answer): Verdict {
  const framed = answer.author === null ? null : (state.frames[answer.author] ?? null);
  const pickers = state.participants.filter((id) => id !== answer.author);
  const picked = (who: string) => pickers.filter((id) => state.matches[id]?.[answer.id] === who);
  return {
    author: answer.author,
    framed,
    correct: picked(answer.author ?? GAME),
    blamed: framed === null ? [] : picked(framed),
  };
}

export function createThatWasntMe(
  questions: readonly Question[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  if (questions.length === 0) throw new Error('That Wasn’t Me needs at least one question.');
  /** Questions asked since the app started, so that a second game asks others. */
  const asked = new Set<string>();

  function newQuestion(
    context: GameContext,
    question: number,
    language: Language,
    usedIds: readonly string[],
  ): GameStep<State> {
    const fresh = questions.filter((candidate) => !usedIds.includes(candidate.id));
    const from = fresh.length > 0 ? fresh : questions;
    const current = from[Math.floor(context.random() * from.length)]!;
    asked.add(current.id);
    const participants = context.players.map((player) => player.id);
    return {
      state: {
        stage: 'write',
        question,
        language,
        participants,
        current,
        usedIds: fresh.length > 0 ? [...usedIds, current.id] : [current.id],
        frames: framesFor(participants, context.random),
        ideas: dealIdeas(
          current[language].ideas ?? [],
          context.players.filter((player) => !player.bot).map((player) => player.id),
          context.players.filter((player) => player.bot).map((player) => player.id),
          context.random,
        ),
        drafts: {},
        submitted: {},
        answers: [],
        matches: {},
        locked: {},
        revealStep: 0,
        earned: {},
      },
      effects: [{ type: 'timer', durationMs: WRITE_MS }],
    };
  }

  function moveOn(state: State, context: GameContext): GameStep<State> {
    return state.question < context.rounds
      ? newQuestion(context, state.question + 1, state.language, state.usedIds)
      : { state, effects: [{ type: 'finish' }] };
  }

  /** Turns what was sent, or else what was typed, into shuffled answers. */
  function startMatching(state: State, context: GameContext): GameStep<State> {
    const answers: Omit<Answer, 'id'>[] = state.participants.flatMap((author) => {
      const text = state.submitted[author] ?? state.drafts[author];
      return text === undefined ? [] : [{ text, author }];
    });
    if (answers.length === 0) return moveOn(state, context);
    if (state.participants.length <= SMALL_GROUP) {
      const fake = shuffle(state.current[state.language].decoys, context.random)
        .map(answerText)
        .find((decoy) => !answers.some((answer) => nearlySame(answer.text, decoy)));
      if (fake !== undefined) answers.push({ text: fake, author: null });
    }
    return {
      state: {
        ...state,
        stage: 'match',
        answers: shuffle(answers, context.random).map((answer, i) => ({
          id: `q${state.question}-${i}`,
          ...answer,
        })),
      },
      effects: [{ type: 'timer', durationMs: MATCH_MS }],
    };
  }

  /** Unmasks answers up to `step` and awards their points. */
  function revealTo(state: State, step: number): GameStep<State> {
    const effects: Effect[] = [];
    const earned = { ...state.earned };
    const award = (playerId: PlayerId, points: number) => {
      earned[playerId] = (earned[playerId] ?? 0) + points;
      effects.push({ type: 'award', playerId, points });
    };
    for (const answer of state.answers.slice(state.revealStep, step)) {
      const { author, correct, blamed } = verdict(state, answer);
      for (const id of correct) award(id, POINTS);
      if (author !== null && blamed.length > 0) award(author, blamed.length * POINTS);
    }
    const last = step >= state.answers.length;
    effects.push({ type: 'timer', durationMs: last ? RESULTS_MS : REVEAL_STEP_MS });
    return { state: { ...state, revealStep: step, earned }, effects };
  }

  const startReveal = (state: State): GameStep<State> => ({
    state: { ...state, stage: 'reveal', revealStep: 0 },
    effects: [{ type: 'timer', durationMs: REVEAL_START_MS }],
  });

  function next(state: State, context: GameContext, skipped: boolean): GameStep<State> {
    switch (state.stage) {
      case 'write':
        return startMatching(state, context);
      case 'match':
        return startReveal(state);
      case 'reveal':
        if (state.revealStep < state.answers.length) {
          return revealTo(state, skipped ? state.answers.length : state.revealStep + 1);
        }
        return moveOn(state, context);
    }
  }

  /** Moves on early once every connected player in the question has acted. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused || state.stage === 'reveal') return null;
    const present = context.players.filter(
      (player) => player.connected && state.participants.includes(player.id),
    );
    const acted = state.stage === 'write' ? state.submitted : state.locked;
    if (present.length === 0 || present.some((player) => acted[player.id] === undefined)) {
      return null;
    }
    return next(state, context, false);
  }

  /** Forgets everything belonging to players who were removed. */
  function dropRemoved(state: State, context: GameContext): State {
    const present = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => present.has(id))) return state;
    const keep = <Value>(record: Record<PlayerId, Value>) => onlyPlayers(record, present);
    const answers = state.answers.filter(
      (answer) => answer.author === null || present.has(answer.author),
    );
    const revealed = state.answers.slice(0, state.revealStep);
    return {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      frames: Object.fromEntries(
        Object.entries(keep(state.frames)).filter(([, target]) => present.has(target)),
      ),
      ideas: keep(state.ideas),
      drafts: keep(state.drafts),
      submitted: keep(state.submitted),
      answers,
      matches: keep(state.matches),
      locked: keep(state.locked),
      earned: keep(state.earned),
      revealStep: revealed.filter((answer) => answers.includes(answer)).length,
    };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.question !== state.question || !state.participants.includes(playerId)) {
      return ignored;
    }

    if (command.kind === 'draft' || command.kind === 'answer') {
      if (state.stage !== 'write' || state.submitted[playerId] !== undefined) return ignored;
      const cleaned = cleanText(command.text, MAX_ANSWER_LENGTH);
      const text = cleaned === null ? '' : answerText(cleaned);
      if (command.kind === 'draft') {
        const drafts = { ...state.drafts };
        if (text === '') delete drafts[playerId];
        else drafts[playerId] = text;
        return { state: { ...state, drafts }, effects: [], quiet: true };
      }
      if (context.paused || text === '') return ignored;
      const changed = { ...state, submitted: { ...state.submitted, [playerId]: text } };
      return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }

    if (context.paused || state.stage !== 'match' || state.locked[playerId]) return ignored;

    if (command.kind === 'done') {
      const changed: State = { ...state, locked: { ...state.locked, [playerId]: true } };
      return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }

    const answer = state.answers.find((candidate) => candidate.id === command.answerId);
    if (!answer || answer.author === playerId) return ignored;
    const known =
      command.who === GAME
        ? state.answers.some((candidate) => candidate.author === null)
        : command.who !== playerId && state.participants.includes(command.who);
    if (!known) return ignored;
    const mine = { ...state.matches[playerId], [answer.id]: command.who };
    return { state: { ...state, matches: { ...state.matches, [playerId]: mine } }, effects: [] };
  }

  function frameOf(state: State, playerId: PlayerId, context: GameContext): PlayerGame['frame'] {
    const target = context.players.find(
      (player) => player.id === state.frames[playerId] && state.participants.includes(player.id),
    );
    if (!target) return null;
    const character = target.bot
      ? BOT_NAMES.indexOf(target.name as (typeof BOT_NAMES)[number])
      : -1;
    return { id: target.id, name: target.name, character: character < 0 ? null : character };
  }

  /** A ready-made answer, then one guess for every card. A bot cannot know who wrote them. */
  function botMove(state: State, botId: PlayerId, context: GameContext): Command[] {
    const { question } = state;
    if (!state.participants.includes(botId)) return [];
    if (state.stage === 'write') {
      if (state.submitted[botId] !== undefined) return [];
      // A host's own questions may come without ready-made answers.
      const decoys = state.current[state.language].decoys;
      const text =
        state.ideas[botId]?.[0] ??
        answerText(decoys[state.participants.indexOf(botId) % decoys.length]!);
      return [{ kind: 'answer', question, text }];
    }
    if (state.stage !== 'match' || state.locked[botId]) return [];
    const names = [
      ...state.participants.filter((id) => id !== botId),
      ...(hasFake(state) ? [GAME] : []),
    ];
    const cards = state.answers.filter((answer) => answer.author !== botId);
    const guesses = shuffle(names, seeded(context.random));
    return [
      ...cards.map((card, i) => ({
        kind: 'match' as const,
        question,
        answerId: card.id,
        who: guesses[i % guesses.length]!,
      })),
      { kind: 'done', question },
    ];
  }

  const complete = (state: State): boolean =>
    state.stage === 'reveal' && state.revealStep >= state.answers.length;

  const hasFake = (state: State): boolean => state.answers.some((answer) => answer.author === null);

  return {
    id: 'that-wasnt-me',
    introSteps: ['answer', 'frame', 'match', 'score'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, question, text, answerId, who } = data as Record<string, unknown>;
      if (typeof question !== 'number') return null;
      if (kind === 'done') return { kind, question };
      if (kind === 'match') {
        return typeof answerId === 'string' && typeof who === 'string'
          ? { kind, question, answerId, who }
          : null;
      }
      if (kind !== 'draft' && kind !== 'answer') return null;
      return typeof text === 'string' ? { kind, question, text } : null;
    },

    start: (context) => newQuestion(context, 1, context.language, [...asked]),

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const changed = dropRemoved(state, context);
          return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
        }
        case 'timeout':
          return next(state, context, false);
        case 'skip':
          return next(state, context, true);
      }
    },

    nobodyBusy: (state) => state.stage === 'reveal',

    botMove,

    screenView(state, context) {
      const acted = state.stage === 'write' ? state.submitted : state.locked;
      return {
        stage: state.stage,
        question: state.question,
        questions: context.rounds,
        language: state.language,
        text: state.current[state.language].question,
        participants: [...state.participants],
        done: state.stage === 'reveal' ? [] : Object.keys(acted),
        fake: hasFake(state),
        cards: state.answers.map((answer, i) => ({
          id: answer.id,
          text: answer.text,
          result: state.stage === 'reveal' && i < state.revealStep ? verdict(state, answer) : null,
        })),
        reveal: { step: state.revealStep, totalSteps: state.answers.length },
      };
    },

    playerView(state, playerId, context) {
      const waiting = !state.participants.includes(playerId);
      const named = context.players
        .filter((player) => state.participants.includes(player.id))
        .map(({ id, name }) => ({ id, name }));
      return {
        stage: state.stage,
        question: state.question,
        questions: context.rounds,
        language: state.language,
        waiting,
        text: state.current[state.language].question,
        frame: frameOf(state, playerId, context),
        answer: state.submitted[playerId] ?? null,
        ideas:
          state.stage === 'write' && state.submitted[playerId] === undefined
            ? (state.ideas[playerId] ?? [])
            : [],
        others: named.filter((player) => player.id !== playerId),
        fake: hasFake(state),
        cards: waiting
          ? []
          : state.answers.map(({ id, text, author }) => ({ id, text, own: author === playerId })),
        matches: { ...state.matches[playerId] },
        locked: state.locked[playerId] === true,
        points: complete(state) && !waiting ? (state.earned[playerId] ?? 0) : null,
      };
    },
  };
}
