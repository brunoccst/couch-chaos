/** Suspiciously True: hide a strange true fact among answers that the players invent. */
import {
  addLaughs,
  answerText,
  cardsOfPlayers,
  cleanText,
  dealIdeas,
  laughsAreIn,
  makeChoices,
  nearlySame,
  onlyPlayers,
  pickedBy,
  revealOrderOf,
  shuffle,
  type Choice,
  type Effect,
  type GameContext,
  type GameModule,
  type GameStep,
  type Language,
  type PlayerId,
} from '@couch-chaos/core';
import { MAX_ANSWER_LENGTH, type Fact, type Topic } from './facts.ts';

export { GAP, MAX_ANSWER_LENGTH, parseFacts, TOPICS } from './facts.ts';
export type { Fact, Topic } from './facts.ts';

export const CHOOSE_MS = 15_000;
export const LIE_MS = 60_000;
export const GUESS_MS = 30_000;
/** The drum roll before the first card turns over. */
export const REVEAL_START_MS = 3000;
export const REVEAL_STEP_MS = 3500;
/** How long the finished results stay before the next question. */
export const RESULTS_MS = 7000;
export const LAUGHS_MS = 8000;
const TOPIC_CHOICES = 4;

export interface Points {
  /** For picking the true answer. */
  truth: number;
  /** For each player who picks your lie. */
  fool: number;
}

/** The second half counts double and the last question triple. */
export function pointsFor(question: number, questions: number): Points {
  const times = question >= questions ? 3 : question > Math.floor((questions - 1) / 2) ? 2 : 1;
  return { truth: 100 * times, fool: 50 * times };
}

export type Stage = 'choose' | 'lie' | 'guess' | 'reveal' | 'laughs';

/** `question` stops a command that arrives late from counting in the next one. */
export type Command = { question: number } & (
  | { kind: 'topic'; topic: string }
  /** What is typed so far. Used if time runs out. */
  | { kind: 'draft'; text: string }
  | { kind: 'lie'; text: string }
  | { kind: 'pick'; cardId: string }
  | { kind: 'laugh'; cardId: string }
);

export interface State {
  stage: Stage;
  question: number;
  /** Facts and answers stay in this language for the whole game. */
  language: Language;
  /** Who was there when the question started. Later joiners wait. */
  participants: PlayerId[];
  chooser: PlayerId | null;
  topics: Topic[];
  /** Null while the topic is being chosen. */
  fact: Fact | null;
  usedFactIds: string[];
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  /** What each player is offered if they ask for an idea. */
  ideas: Record<PlayerId, string[]>;
  /** Players whose last answer was the true one, who are asked for another. */
  refused: Record<PlayerId, true>;
  cards: Choice[];
  picks: Record<PlayerId, string>;
  laughs: Record<PlayerId, string>;
  /** Laughs each author has had, over the whole game. */
  laughTotals: Record<PlayerId, number>;
  /** Card ids in the order they are revealed. The true one is last. */
  revealOrder: string[];
  revealStep: number;
  /** Points each player got for this question, so far. */
  earned: Record<PlayerId, number>;
}

export interface ShownCard {
  id: string;
  text: string;
  /** Null until the card is revealed. */
  result: { kind: Choice['kind']; authors: PlayerId[]; pickedBy: PlayerId[] } | null;
}

export interface ScreenGame {
  stage: Stage;
  question: number;
  questions: number;
  language: Language;
  points: Points;
  chooser: PlayerId | null;
  topics: Topic[];
  topic: Topic | null;
  /** The fact with its gap, in the game's language. */
  text: string | null;
  participants: PlayerId[];
  /** Who has written, or picked. Never what. */
  done: PlayerId[];
  cards: ShownCard[];
  /** Where the fact comes from, once everything is revealed. */
  source: string | null;
  reveal: { step: number; totalSteps: number };
  /** Who got the most laughs, on the last page. */
  funniest: { players: PlayerId[]; laughs: number } | null;
}

export interface PlayerGame {
  stage: Stage;
  question: number;
  questions: number;
  language: Language;
  /** True for a player who joined after the question started. */
  waiting: boolean;
  /** True for the player who picks the topic. */
  chooses: boolean;
  topics: Topic[];
  text: string | null;
  /** The player's own answer, once sent. */
  answer: string | null;
  /** Ready-made lies for this player, while they still have to write one. */
  ideas: string[];
  /** True if the last answer sent was the true one. Only this player is told. */
  refused: boolean;
  /** Filled from the guessing on. */
  choices: { id: string; text: string; own: boolean }[];
  pick: string | null;
  laugh: string | null;
  /** The points for this question, only once every card is revealed. */
  points: number | null;
}

export function createSuspiciouslyTrue(
  facts: readonly Fact[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  if (facts.length === 0) throw new Error('Suspiciously True needs at least one fact.');
  /** Facts asked since the app started, so that a second game asks others. */
  const asked = new Set<string>();

  function unused(used: readonly string[]): Fact[] {
    const fresh = facts.filter((fact) => !used.includes(fact.id));
    return fresh.length > 0 ? fresh : [...facts];
  }

  function newQuestion(
    context: GameContext,
    question: number,
    carried: Pick<State, 'language' | 'usedFactIds' | 'laughTotals'>,
  ): GameStep<State> {
    const connected = context.players.filter((player) => player.connected);
    const state: State = {
      ...carried,
      stage: 'choose',
      question,
      participants: context.players.map((player) => player.id),
      chooser: connected[(question - 1) % connected.length]?.id ?? null,
      topics: shuffle(
        [...new Set(unused(carried.usedFactIds).map((fact) => fact.topic))],
        context.random,
      ).slice(0, TOPIC_CHOICES),
      fact: null,
      drafts: {},
      submitted: {},
      ideas: {},
      refused: {},
      cards: [],
      picks: {},
      laughs: {},
      revealOrder: [],
      revealStep: 0,
      earned: {},
    };
    // Nobody chooses the topic of the last question.
    if (question >= context.rounds) {
      return startLying({ ...state, chooser: null, topics: [] }, null, context);
    }
    return { state, effects: [{ type: 'timer', durationMs: CHOOSE_MS }] };
  }

  function startLying(state: State, topic: Topic | null, context: GameContext): GameStep<State> {
    const fresh = unused(state.usedFactIds);
    const onTopic = fresh.filter((fact) => fact.topic === topic);
    const from = onTopic.length > 0 ? onTopic : fresh;
    const fact = from[Math.floor(context.random() * from.length)]!;
    asked.add(fact.id);
    const bots = new Set(context.players.filter((p) => p.bot).map((p) => p.id));
    const reused = state.usedFactIds.includes(fact.id);
    return {
      state: {
        ...state,
        stage: 'lie',
        fact,
        // Bots are dealt theirs first, so no person is offered what a bot writes.
        ideas: dealIdeas(
          fact[state.language].ideas ?? [],
          state.participants.filter((id) => !bots.has(id)),
          state.participants.filter((id) => bots.has(id)),
          context.random,
        ),
        usedFactIds: reused ? [fact.id] : [...state.usedFactIds, fact.id],
      },
      effects: [{ type: 'timer', durationMs: LIE_MS }],
    };
  }

  function isTruth(fact: Fact, text: string): boolean {
    return [fact.en, fact.de, fact['pt-BR']].some(({ truth }) => nearlySame(truth, text));
  }

  /** Turns what was sent, or else what was typed, into shuffled cards. */
  function startGuessing(state: State, context: GameContext): GameStep<State> {
    const fact = state.fact!;
    const lies = context.players.flatMap((player) => {
      if (!state.participants.includes(player.id)) return [];
      const text = state.submitted[player.id] ?? state.drafts[player.id];
      // A half-typed truth that time ran out on adds no card.
      if (text === undefined || isTruth(fact, text)) return [];
      return [{ playerId: player.id, text }];
    });
    const cards = makeChoices({
      truth: answerText(fact[state.language].truth),
      lies,
      decoys: fact[state.language].decoys.map(answerText),
      random: context.random,
      idPrefix: `q${state.question}`,
    });
    return {
      state: { ...state, stage: 'guess', cards },
      effects: [{ type: 'timer', durationMs: GUESS_MS }],
    };
  }

  function startReveal(state: State): GameStep<State> {
    const revealOrder = revealOrderOf(state.cards, state.picks);
    return {
      state: { ...state, stage: 'reveal', revealOrder, revealStep: 0 },
      effects: [{ type: 'timer', durationMs: REVEAL_START_MS }],
    };
  }

  /** Reveals cards up to `step` and awards their points. */
  function revealTo(state: State, step: number, context: GameContext): GameStep<State> {
    const points = pointsFor(state.question, context.rounds);
    const effects: Effect[] = [];
    const earned = { ...state.earned };
    const award = (playerId: PlayerId, amount: number) => {
      earned[playerId] = (earned[playerId] ?? 0) + amount;
      effects.push({ type: 'award', playerId, points: amount });
    };
    for (const cardId of state.revealOrder.slice(state.revealStep, step)) {
      const card = state.cards.find((candidate) => candidate.id === cardId)!;
      const pickers = pickedBy(state.picks, cardId);
      if (card.kind === 'truth') for (const id of pickers) award(id, points.truth);
      else if (pickers.length > 0) {
        for (const id of card.authors) award(id, pickers.length * points.fool);
      }
    }
    const last = step >= state.revealOrder.length;
    effects.push({ type: 'timer', durationMs: last ? RESULTS_MS : REVEAL_STEP_MS });
    return { state: { ...state, revealStep: step, earned }, effects };
  }

  function moveOn(state: State, context: GameContext): GameStep<State> {
    const laughTotals = addLaughs(state.laughTotals, state.laughs, state.cards);
    if (state.question < context.rounds) {
      const { language, usedFactIds } = state;
      return newQuestion(context, state.question + 1, { language, usedFactIds, laughTotals });
    }
    if (Object.keys(laughTotals).length === 0) return { state, effects: [{ type: 'finish' }] };
    return {
      state: { ...state, stage: 'laughs', laughs: {}, laughTotals },
      effects: [{ type: 'timer', durationMs: LAUGHS_MS }],
    };
  }

  function next(state: State, context: GameContext, skipped: boolean): GameStep<State> {
    switch (state.stage) {
      case 'choose': {
        const topic = state.topics[Math.floor(context.random() * state.topics.length)] ?? null;
        return startLying(state, topic, context);
      }
      case 'lie':
        return startGuessing(state, context);
      case 'guess':
        return startReveal(state);
      case 'reveal':
        if (state.revealStep < state.revealOrder.length) {
          const step = skipped ? state.revealOrder.length : state.revealStep + 1;
          return revealTo(state, step, context);
        }
        return moveOn(state, context);
      case 'laughs':
        return { state, effects: [{ type: 'finish' }] };
    }
  }

  /** Moves on early once every connected player in the question has acted. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused) return null;
    const present = context.players.filter(
      (player) => player.connected && state.participants.includes(player.id),
    );
    if (present.length === 0) return null;
    if (state.stage === 'lie') {
      return present.every((player) => state.submitted[player.id] !== undefined)
        ? startGuessing(state, context)
        : null;
    }
    if (state.stage === 'guess') {
      return present.every((player) => state.picks[player.id] !== undefined)
        ? startReveal(state)
        : null;
    }
    return null;
  }

  /** Forgets everything belonging to players who were removed. */
  function dropRemoved(state: State, context: GameContext): State {
    const present = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => present.has(id))) return state;
    const keep = <Value>(record: Record<PlayerId, Value>) => onlyPlayers(record, present);
    const cards = cardsOfPlayers(state.cards, present);
    const ids = new Set(cards.map((card) => card.id));
    const onTable = (record: Record<PlayerId, string>) =>
      Object.fromEntries(Object.entries(keep(record)).filter(([, id]) => ids.has(id)));
    const revealed = state.revealOrder.slice(0, state.revealStep);
    return {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      chooser: state.chooser !== null && present.has(state.chooser) ? state.chooser : null,
      drafts: keep(state.drafts),
      submitted: keep(state.submitted),
      ideas: keep(state.ideas),
      refused: keep(state.refused),
      cards,
      picks: onTable(state.picks),
      laughs: onTable(state.laughs),
      laughTotals: keep(state.laughTotals),
      earned: keep(state.earned),
      revealOrder: state.revealOrder.filter((id) => ids.has(id)),
      revealStep: revealed.filter((id) => ids.has(id)).length,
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

    if (command.kind === 'draft' || command.kind === 'lie') {
      if (state.stage !== 'lie' || state.submitted[playerId] !== undefined) return ignored;
      const cleaned = cleanText(command.text, MAX_ANSWER_LENGTH);
      const text = cleaned === null ? '' : answerText(cleaned);
      if (command.kind === 'draft') {
        const drafts = { ...state.drafts };
        if (text === '') delete drafts[playerId];
        else drafts[playerId] = text;
        return { state: { ...state, drafts }, effects: [], quiet: true };
      }
      if (context.paused || text === '') return ignored;
      if (isTruth(state.fact!, text)) {
        return {
          state: { ...state, refused: { ...state.refused, [playerId]: true } },
          effects: [],
        };
      }
      const refused = { ...state.refused };
      delete refused[playerId];
      const changed = { ...state, refused, submitted: { ...state.submitted, [playerId]: text } };
      return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }

    if (context.paused) return ignored;

    if (command.kind === 'topic') {
      const topic = state.topics.find((candidate) => candidate === command.topic);
      if (state.stage !== 'choose' || playerId !== state.chooser || !topic) return ignored;
      return startLying(state, topic, context);
    }

    const card = state.cards.find((candidate) => candidate.id === command.cardId);
    if (!card || card.authors.includes(playerId)) return ignored;

    if (command.kind === 'pick') {
      if (state.stage !== 'guess' || state.picks[playerId] !== undefined) return ignored;
      const changed = { ...state, picks: { ...state.picks, [playerId]: card.id } };
      return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }

    // One laugh each, once the player has picked.
    const after = state.stage === 'reveal' || (state.stage === 'guess' && state.picks[playerId]);
    if (!after || state.laughs[playerId] !== undefined) return ignored;
    return { state: { ...state, laughs: { ...state.laughs, [playerId]: card.id } }, effects: [] };
  }

  function complete(state: State): boolean {
    return state.stage === 'reveal' && state.revealStep >= state.revealOrder.length;
  }

  function shown(state: State, card: Choice): ShownCard {
    const revealed =
      state.stage === 'reveal' &&
      (complete(state) || state.revealOrder.slice(0, state.revealStep).includes(card.id));
    return {
      id: card.id,
      text: card.text,
      result: revealed
        ? { kind: card.kind, authors: [...card.authors], pickedBy: pickedBy(state.picks, card.id) }
        : null,
    };
  }

  function funniest(state: State): ScreenGame['funniest'] {
    if (state.stage !== 'laughs') return null;
    const most = Math.max(...Object.values(state.laughTotals));
    return {
      players: Object.keys(state.laughTotals).filter((id) => state.laughTotals[id] === most),
      laughs: most,
    };
  }

  return {
    id: 'suspiciously-true',
    length: { choices: [5, 7, 9], standard: 7 },
    introSteps: ['lie', 'find', 'score', 'laugh'].map((id) => ({ id, durationMs: 5769 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, question, topic, text, cardId } = data as Record<string, unknown>;
      if (typeof question !== 'number') return null;
      if (kind === 'topic') return typeof topic === 'string' ? { kind, question, topic } : null;
      if (kind === 'pick' || kind === 'laugh') {
        return typeof cardId === 'string' ? { kind, question, cardId } : null;
      }
      if (kind !== 'draft' && kind !== 'lie') return null;
      return typeof text === 'string' ? { kind, question, text } : null;
    },

    start: (context) =>
      newQuestion(context, 1, {
        language: context.language,
        usedFactIds: [...asked],
        laughTotals: {},
      }),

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

    nobodyBusy: (state, context) =>
      state.stage === 'laughs' ||
      // Skipping the reveal shows every card. After that, someone may still want to laugh.
      (state.stage === 'reveal' &&
        (!complete(state) || laughsAreIn(state, context.players, state.cards))),

    botMove(state, botId, context) {
      if (!state.participants.includes(botId)) return [];
      const { question } = state;
      const some = <Item>(from: readonly Item[]) =>
        from[Math.floor(context.random() * from.length)];
      if (state.stage === 'choose') {
        const topic = state.chooser === botId ? some(state.topics) : undefined;
        return topic ? [{ kind: 'topic', question, topic }] : [];
      }
      if (state.stage === 'lie' && state.submitted[botId] === undefined) {
        // Its ready-made lie. A host's own facts may have none: then one of the false answers.
        const fact = state.fact!;
        const idea = state.ideas[botId]?.[0];
        if (idea !== undefined) return [{ kind: 'lie', question, text: idea }];
        const lies = fact[state.language].decoys.filter((decoy) => !isTruth(fact, decoy));
        const taken = Object.values(state.submitted);
        const free = lies.filter((lie) => !taken.some((other) => nearlySame(other, lie)));
        const text = some(free.length > 0 ? free : lies);
        return text ? [{ kind: 'lie', question, text }] : [];
      }
      if (state.stage === 'guess' && state.picks[botId] === undefined) {
        // At random: it must not know which card is true.
        const card = some(state.cards.filter(({ authors }) => !authors.includes(botId)));
        return card ? [{ kind: 'pick', question, cardId: card.id }] : [];
      }
      return [];
    },

    screenView(state, context) {
      const acted = state.stage === 'lie' ? state.submitted : state.picks;
      return {
        stage: state.stage,
        question: state.question,
        questions: context.rounds,
        language: state.language,
        points: pointsFor(state.question, context.rounds),
        chooser: state.chooser,
        topics: state.stage === 'choose' ? [...state.topics] : [],
        topic: state.fact?.topic ?? null,
        text: state.fact?.[state.language].text ?? null,
        participants: [...state.participants],
        done: state.stage === 'lie' || state.stage === 'guess' ? Object.keys(acted) : [],
        cards:
          state.stage === 'guess' || state.stage === 'reveal'
            ? state.cards.map((card) => shown(state, card))
            : [],
        source: complete(state) ? state.fact!.source : null,
        reveal: { step: state.revealStep, totalSteps: state.revealOrder.length },
        funniest: funniest(state),
      };
    },

    playerView(state, playerId, context) {
      const waiting = !state.participants.includes(playerId);
      const chooses = state.stage === 'choose' && state.chooser === playerId;
      const guessing = state.stage === 'guess' || state.stage === 'reveal';
      return {
        stage: state.stage,
        question: state.question,
        questions: context.rounds,
        language: state.language,
        waiting,
        chooses,
        topics: chooses ? [...state.topics] : [],
        text: state.fact?.[state.language].text ?? null,
        answer: state.submitted[playerId] ?? null,
        ideas:
          state.stage === 'lie' && state.submitted[playerId] === undefined
            ? (state.ideas[playerId] ?? [])
            : [],
        refused: state.stage === 'lie' && state.refused[playerId] === true,
        choices:
          guessing && !waiting
            ? state.cards.map(({ id, text, authors }) => ({
                id,
                text,
                own: authors.includes(playerId),
              }))
            : [],
        pick: state.picks[playerId] ?? null,
        laugh: state.laughs[playerId] ?? null,
        points: complete(state) && !waiting ? (state.earned[playerId] ?? 0) : null,
      };
    },
  };
}
