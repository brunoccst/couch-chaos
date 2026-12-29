import {
  cleanText,
  dealIdeas,
  people,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type PlayerId,
} from '@couch-chaos/core';

import { GENERAL_IDEAS, MAX_ANSWER_LENGTH, type Prompt, type PromptText } from './prompts.ts';

export const POINTS_PER_VOTE = 100;
/** With this many ideas, four writers are offered three each and eight one each. */
export const IDEAS_PER_PROMPT = 12;

export const PROMPT_MS = 5000;
export const ANSWER_MS = 75_000;
export const VOTE_MS = 30_000;
/** The drum roll before the first card turns over. */
export const REVEAL_START_MS = 3000;
export const REVEAL_STEP_MS = 2500;
/** How long the finished results stay before the next round. */
export const RESULTS_MS = 8000;

export type Stage = 'prompt' | 'answer' | 'vote' | 'results';

/** `round` stops a command that arrives late from counting in the next round. */
export type Command =
  /** What is typed so far. Used if time runs out. */
  | { kind: 'draft'; round: number; text: string }
  | { kind: 'answer'; round: number; text: string }
  | { kind: 'vote'; round: number; answerId: string };

interface Answer {
  /** Given out after shuffling, so it says nothing about the author. */
  id: string;
  playerId: PlayerId;
  author: string;
  text: string;
}

export interface State {
  stage: Stage;
  round: number;
  prompt: Prompt;
  usedPromptIds: string[];
  /** Who was there when the round started. Later joiners wait. */
  participants: PlayerId[];
  /** What each player is offered if they ask for an idea. */
  ideas: Record<PlayerId, PromptText[]>;
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  /** Filled when voting starts, in the order the cards are shown. */
  answers: Answer[];
  votes: Record<PlayerId, string>;
  /** Answer ids in the order they are revealed, fewest votes first. */
  revealOrder: string[];
  revealStep: number;
}

export interface Card {
  id: string;
  text: string;
  /** Null until the card is revealed. */
  result: { author: string; playerId: PlayerId; votes: number; winner: boolean } | null;
}

export interface ScreenGame {
  stage: Stage;
  round: number;
  rounds: number;
  prompt: PromptText;
  participants: PlayerId[];
  /** Who has answered, or voted. Never what. */
  done: PlayerId[];
  cards: Card[];
  reveal: { step: number; totalSteps: number };
}

export interface PlayerGame {
  stage: Stage;
  round: number;
  rounds: number;
  prompt: PromptText;
  /** True for a player who joined after the round started. */
  waiting: boolean;
  /** The player's own answer, once sent. */
  answer: string | null;
  /** Ready-made answers for this player, while they still have to write one. */
  ideas: PromptText[];
  /** Filled while voting. */
  choices: { id: string; text: string; own: boolean }[];
  vote: string | null;
  /** The player's own result, only once every card is revealed. */
  result: { votes: number; points: number; winner: boolean } | null;
}

export function createBadAnswers(
  prompts: readonly Prompt[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  if (prompts.length === 0) throw new Error('Bad Answers Only needs at least one prompt.');

  function newRound(context: GameContext, round: number, used: readonly string[]): GameStep<State> {
    let fresh = prompts.filter((prompt) => !used.includes(prompt.id));
    const reuse = fresh.length === 0;
    if (reuse) fresh = [...prompts];
    const prompt = fresh[Math.floor(context.random() * fresh.length)]!;
    const own = prompt.ideas ?? [];
    const pool = own.length < IDEAS_PER_PROMPT ? [...own, ...GENERAL_IDEAS] : own;
    const participants = context.players.map((player) => player.id);
    const state: State = {
      stage: 'prompt',
      round,
      prompt,
      usedPromptIds: reuse ? [prompt.id] : [...used, prompt.id],
      participants,
      ideas: dealIdeas(
        pool,
        people(context.players).map((player) => player.id),
        context.players.filter((player) => player.bot).map((player) => player.id),
        context.random,
      ),
      drafts: {},
      submitted: {},
      answers: [],
      votes: {},
      revealOrder: [],
      revealStep: 0,
    };
    return { state, effects: [{ type: 'timer', durationMs: PROMPT_MS }] };
  }

  function startAnswering(state: State): GameStep<State> {
    return {
      state: { ...state, stage: 'answer' },
      effects: [{ type: 'timer', durationMs: ANSWER_MS }],
    };
  }

  /** Turns what was sent, or else what was typed, into shuffled cards. */
  function startVoting(state: State, context: GameContext): GameStep<State> {
    const entries = context.players.flatMap((player) => {
      if (!state.participants.includes(player.id)) return [];
      const text = state.submitted[player.id] ?? state.drafts[player.id];
      return text === undefined ? [] : [{ playerId: player.id, author: player.name, text }];
    });
    for (let i = entries.length - 1; i > 0; i -= 1) {
      const j = Math.floor(context.random() * (i + 1));
      [entries[i], entries[j]] = [entries[j]!, entries[i]!];
    }
    const answers = entries.map((entry, i) => ({ id: `r${state.round}-${i}`, ...entry }));
    const next: State = { ...state, stage: 'vote', answers };
    // With fewer than two answers there is nothing to choose between.
    if (answers.length < 2) return startResults(next);
    return { state: next, effects: [{ type: 'timer', durationMs: VOTE_MS }] };
  }

  function votesFor(state: State, answerId: string): number {
    return Object.values(state.votes).filter((vote) => vote === answerId).length;
  }

  function startResults(state: State): GameStep<State> {
    const revealOrder = [...state.answers]
      .sort((a, b) => votesFor(state, a.id) - votesFor(state, b.id))
      .map((answer) => answer.id);
    return {
      state: { ...state, stage: 'results', revealOrder, revealStep: 0 },
      effects: [
        { type: 'timer', durationMs: revealOrder.length > 0 ? REVEAL_START_MS : RESULTS_MS },
      ],
    };
  }

  /** Reveals cards up to `step` and awards their points. */
  function revealTo(state: State, step: number): GameStep<State> {
    const effects: Effect[] = [];
    for (const answerId of state.revealOrder.slice(state.revealStep, step)) {
      const answer = state.answers.find((candidate) => candidate.id === answerId)!;
      const points = votesFor(state, answerId) * POINTS_PER_VOTE;
      if (points > 0) effects.push({ type: 'award', playerId: answer.playerId, points });
    }
    const last = step >= state.revealOrder.length;
    effects.push({ type: 'timer', durationMs: last ? RESULTS_MS : REVEAL_STEP_MS });
    return { state: { ...state, revealStep: step }, effects };
  }

  function nextRound(state: State, context: GameContext): GameStep<State> {
    if (state.round >= context.rounds) return { state, effects: [{ type: 'finish' }] };
    return newRound(context, state.round + 1, state.usedPromptIds);
  }

  /** Moves on early once every connected player in the round has acted. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused) return null;
    const present = context.players.filter(
      (player) => player.connected && state.participants.includes(player.id),
    );
    if (present.length === 0) return null;
    if (state.stage === 'answer') {
      return present.every((player) => state.submitted[player.id] !== undefined)
        ? startVoting(state, context)
        : null;
    }
    if (state.stage === 'vote') {
      const done = present.every(
        (player) =>
          state.votes[player.id] !== undefined ||
          state.answers.every((answer) => answer.playerId === player.id),
      );
      return done ? startResults(state) : null;
    }
    return null;
  }

  /** Forgets everything belonging to players who were removed. */
  function dropRemoved(state: State, context: GameContext): State {
    const present = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => present.has(id))) return state;
    const keep = <Value>(record: Record<PlayerId, Value>): Record<PlayerId, Value> =>
      Object.fromEntries(Object.entries(record).filter(([id]) => present.has(id)));
    const answers = state.answers.filter((answer) => present.has(answer.playerId));
    const answerIds = new Set(answers.map((answer) => answer.id));
    const revealed = state.revealOrder.slice(0, state.revealStep);
    return {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      ideas: keep(state.ideas),
      drafts: keep(state.drafts),
      submitted: keep(state.submitted),
      answers,
      votes: Object.fromEntries(
        Object.entries(keep(state.votes)).filter(([, answerId]) => answerIds.has(answerId)),
      ),
      revealOrder: state.revealOrder.filter((id) => answerIds.has(id)),
      revealStep: revealed.filter((id) => answerIds.has(id)).length,
    };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.round !== state.round || !state.participants.includes(playerId)) return ignored;

    if (command.kind === 'vote') {
      const answer = state.answers.find((candidate) => candidate.id === command.answerId);
      if (context.paused || state.stage !== 'vote' || state.votes[playerId] !== undefined) {
        return ignored;
      }
      if (!answer || answer.playerId === playerId) return ignored;
      const next = { ...state, votes: { ...state.votes, [playerId]: answer.id } };
      return endStageIfAllDone(next, context) ?? { state: next, effects: [] };
    }

    if (state.stage !== 'answer' || state.submitted[playerId] !== undefined) return ignored;
    const text = cleanText(command.text, MAX_ANSWER_LENGTH);
    if (command.kind === 'draft') {
      const drafts = { ...state.drafts };
      if (text === null) delete drafts[playerId];
      else drafts[playerId] = text;
      return { state: { ...state, drafts }, effects: [], quiet: true };
    }
    if (context.paused || text === null) return ignored;
    const next = { ...state, submitted: { ...state.submitted, [playerId]: text } };
    return endStageIfAllDone(next, context) ?? { state: next, effects: [] };
  }

  function card(state: State, answer: Answer): Card {
    const revealed = state.revealOrder.slice(0, state.revealStep).includes(answer.id);
    if (state.stage !== 'results' || !revealed) {
      return { id: answer.id, text: answer.text, result: null };
    }
    const votes = votesFor(state, answer.id);
    const complete = state.revealStep >= state.revealOrder.length;
    const most = Math.max(...state.answers.map((other) => votesFor(state, other.id)));
    return {
      id: answer.id,
      text: answer.text,
      result: {
        author: answer.author,
        playerId: answer.playerId,
        votes,
        winner: complete && votes > 0 && votes === most,
      },
    };
  }

  return {
    id: 'bad-answers',
    // One bar of the introduction music is about 2.3 s; each step lasts two and a half.
    introSteps: ['write', 'anonymous', 'vote', 'score'].map((id) => ({ id, durationMs: 5769 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, round, text, answerId } = data as Record<string, unknown>;
      if (typeof round !== 'number') return null;
      if (kind === 'vote') {
        return typeof answerId === 'string' ? { kind, round, answerId } : null;
      }
      if (kind !== 'draft' && kind !== 'answer') return null;
      return typeof text === 'string' ? { kind, round, text } : null;
    },

    start: (context) => newRound(context, 1, []),

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const next = dropRemoved(state, context);
          return endStageIfAllDone(next, context) ?? { state: next, effects: [] };
        }
        case 'timeout':
        case 'skip':
          if (state.stage === 'prompt') return startAnswering(state);
          if (state.stage === 'answer') return startVoting(state, context);
          if (state.stage === 'vote') return startResults(state);
          if (state.revealStep < state.revealOrder.length) {
            const step = event.type === 'skip' ? state.revealOrder.length : state.revealStep + 1;
            return revealTo(state, step);
          }
          return nextRound(state, context);
      }
    },

    nobodyBusy: (state) => state.stage === 'prompt' || state.stage === 'results',

    botMove(state, botId, context) {
      if (!state.participants.includes(botId)) return [];
      const { round } = state;
      if (state.stage === 'answer' && state.submitted[botId] === undefined) {
        // The idea dealt to it, which nobody else is offered, in the shared screen's language.
        const idea = state.ideas[botId]?.[0];
        return idea ? [{ kind: 'answer', round, text: idea[context.language] }] : [];
      }
      if (state.stage === 'vote' && state.votes[botId] === undefined) {
        const others = state.answers.filter((answer) => answer.playerId !== botId);
        const answer = others[Math.floor(context.random() * others.length)];
        return answer ? [{ kind: 'vote', round, answerId: answer.id }] : [];
      }
      return [];
    },

    screenView(state, context) {
      const done = state.stage === 'answer' ? state.submitted : state.votes;
      const hidden = state.stage === 'prompt' || state.stage === 'answer';
      return {
        stage: state.stage,
        round: state.round,
        rounds: context.rounds,
        prompt: texts(state.prompt),
        participants: [...state.participants],
        done: state.stage === 'results' || state.stage === 'prompt' ? [] : Object.keys(done),
        cards: hidden ? [] : state.answers.map((answer) => card(state, answer)),
        reveal: { step: state.revealStep, totalSteps: state.revealOrder.length },
      };
    },

    playerView(state, playerId, context) {
      const waiting = !state.participants.includes(playerId);
      const own = state.answers.find((answer) => answer.playerId === playerId);
      const complete = state.stage === 'results' && state.revealStep >= state.revealOrder.length;
      const ownCard = own && complete ? card(state, own).result : null;
      return {
        stage: state.stage,
        round: state.round,
        rounds: context.rounds,
        prompt: texts(state.prompt),
        waiting,
        answer: state.submitted[playerId] ?? own?.text ?? null,
        ideas:
          state.stage === 'answer' && state.submitted[playerId] === undefined
            ? (state.ideas[playerId] ?? [])
            : [],
        choices:
          state.stage === 'vote' && !waiting
            ? state.answers.map(({ id, text, playerId: author }) => ({
                id,
                text,
                own: author === playerId,
              }))
            : [],
        vote: state.votes[playerId] ?? null,
        result: ownCard && {
          votes: ownCard.votes,
          points: ownCard.votes * POINTS_PER_VOTE,
          winner: ownCard.winner,
        },
      };
    },
  };
}

function texts({ en, de, 'pt-BR': ptBR }: Prompt): PromptText {
  return { en, de, 'pt-BR': ptBR };
}

export * from './prompts.ts';
export * from './starter.ts';
