/** That's Not a Horse: draw on the phone, then hide what it was among titles the others invent. */
import {
  addLaughs,
  answerText,
  cardsOfPlayers,
  cleanText,
  dealIdeas,
  IDEAS_SHOWN,
  laughsAreIn,
  makeChoices,
  nearlySame,
  onlyPlayers,
  people,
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
import { isDrawingText, MAX_DRAWING_LENGTH, MAX_PART_LENGTH } from './drawing.ts';
import { MAX_TITLE_LENGTH, type Prompt } from './prompts.ts';
import { sketch, SKETCHED } from './sketches.ts';

export * from './drawing.ts';
export { MAX_TITLE_LENGTH, parsePrompts } from './prompts.ts';
export type { Prompt } from './prompts.ts';
export { sketch, SKETCHED } from './sketches.ts';

/** Choosing what to draw takes some of it. */
export const DRAW_MS = 100_000;
export const TITLE_MS = 45_000;
export const GUESS_MS = 30_000;
export const REVEAL_START_MS = 3000;
export const REVEAL_STEP_MS = 2500;
export const RESULTS_MS = 5000;
export const LAUGHS_MS = 8000;

/** For the guesser who finds the real title, and as much for the artist. */
export const TRUTH_POINTS = 100;
/** For each player who picks your title. */
export const FOOL_POINTS = 50;

/** As a length, lets the number of players decide. */
export const AUTO = 0;

export function drawingsEach(chosen: number, players: number): number {
  return chosen === AUTO ? (players <= 5 ? 2 : 1) : chosen;
}

export type Stage = 'draw' | 'title' | 'guess' | 'reveal' | 'laughs';

/** `turn` stops a command that arrives late from counting in the next stage. */
export type Command = { turn: number } &
  /** More of the drawing, which starts at character `from` of the whole. */
  (
    | { kind: 'part'; from: number; text: string }
    | { kind: 'done' }
    /** Which of the offered things to draw. */
    | { kind: 'choose'; promptId: string }
    /** What is typed so far. Used if time runs out. */
    | { kind: 'draft'; text: string }
    | { kind: 'title'; text: string }
    | { kind: 'pick'; cardId: string }
    | { kind: 'laugh'; cardId: string }
  );

export interface State {
  stage: Stage;
  /** Counts the drawing rounds and the drawings shown, so that each has a number of its own. */
  turn: number;
  round: number;
  rounds: number;
  /** Prompts and titles stay in this language for the whole game. */
  language: Language;
  /** Who takes part in this stage. Later joiners wait. */
  participants: PlayerId[];
  /** What each artist may draw, what they chose, and what they drew. */
  offers: Record<PlayerId, Prompt[]>;
  prompts: Record<PlayerId, Prompt>;
  drawings: Record<PlayerId, string>;
  done: Record<PlayerId, true>;
  /** Tells a phone which of its saved drawings belongs to this round. */
  sheet: string;
  /** Artists whose drawings are still to be shown. */
  queue: PlayerId[];
  artist: PlayerId | null;
  usedPromptIds: string[];
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  /** The titles each player is offered if they ask for an idea. */
  ideas: Record<PlayerId, string[]>;
  /** Players whose last title was the true one, who are asked for another. */
  refused: Record<PlayerId, true>;
  cards: Choice[];
  picks: Record<PlayerId, string>;
  laughs: Record<PlayerId, string>;
  laughTotals: Record<PlayerId, number>;
  revealOrder: string[];
  revealStep: number;
  earned: Record<PlayerId, number>;
}

export interface ShownCard {
  id: string;
  text: string;
  result: { kind: Choice['kind']; authors: PlayerId[]; pickedBy: PlayerId[] } | null;
}

export interface ScreenGame {
  stage: Stage;
  turn: number;
  round: number;
  rounds: number;
  language: Language;
  participants: PlayerId[];
  /** Who has finished drawing, written, or picked. Never what. */
  done: PlayerId[];
  artist: PlayerId | null;
  /** The drawing being shown. Null while players draw. */
  drawing: string | null;
  cards: ShownCard[];
  reveal: { step: number; totalSteps: number };
  funniest: { players: PlayerId[]; laughs: number } | null;
}

export interface PlayerGame {
  stage: Stage;
  turn: number;
  language: Language;
  /** True for a player who joined after this stage's round or drawing started. */
  waiting: boolean;
  /** While drawing: the things to choose from, until one is chosen. */
  offers: { id: string; prompt: Record<Language, string> }[];
  /** While drawing: what to draw, in every language so that each artist can read it. */
  prompt: Record<Language, string> | null;
  sheet: string;
  /** The player's own drawing as far as the host has it. Only while drawing. */
  drawing: string;
  finished: boolean;
  /** True if the drawing being shown is this player's. */
  artist: boolean;
  answer: string | null;
  /** Ready-made titles for this player, while they still have to write one. */
  ideas: string[];
  refused: boolean;
  choices: { id: string; text: string; own: boolean }[];
  pick: string | null;
  laugh: string | null;
  points: number | null;
}

export function createThatsNotAHorse(
  prompts: readonly Prompt[],
): GameModule<State, Command, ScreenGame, PlayerGame> {
  if (prompts.length === 0) throw new Error("That's Not a Horse needs at least one prompt.");
  /** Prompts given out since the app started, so that a second game gives others. */
  const asked = new Set<string>();

  type Carried = Pick<State, 'language' | 'rounds' | 'usedPromptIds' | 'laughTotals'>;

  function emptyTurn() {
    return {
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
  }

  function newRound(
    context: GameContext,
    round: number,
    turn: number,
    carried: Carried,
  ): GameStep<State> {
    let used = carried.usedPromptIds;
    const artists = context.players.map((player) => player.id);
    const persons = people(context.players).map((player) => player.id);
    const bots = context.players.filter((player) => player.bot).map((player) => player.id);
    let fresh = prompts.filter((prompt) => !used.includes(prompt.id));
    if (fresh.length < artists.length * IDEAS_SHOWN) {
      used = [];
      fresh = [...prompts];
    }
    let offers: Record<PlayerId, Prompt[]> = {};
    if (bots.length > 0) {
      // A bot can only draw what there is a sketch of, so those are kept for the bots.
      const sketched = (list: readonly Prompt[]) => list.filter(({ id }) => SKETCHED.has(id));
      let pool = sketched(fresh);
      if (pool.length < bots.length) pool = sketched(prompts);
      offers = dealIdeas(pool, [], bots, context.random);
      fresh = fresh.filter(({ id }) => !SKETCHED.has(id));
      if (fresh.length === 0) fresh = [...prompts];
    }
    Object.assign(offers, dealIdeas(fresh, persons, [], context.random));
    for (const artist of artists) {
      // A list too short to deal from: everyone still gets something to draw.
      if (offers[artist]!.length === 0) {
        offers[artist] = [fresh[Math.floor(context.random() * fresh.length)]!];
      }
    }
    const state: State = {
      ...carried,
      ...emptyTurn(),
      usedPromptIds: used,
      stage: 'draw',
      turn,
      round,
      participants: artists,
      offers,
      prompts: {},
      drawings: {},
      done: {},
      sheet: `${turn}-${Math.floor(context.random() * 1e9)}`,
      queue: [],
      artist: null,
    };
    return { state, effects: [{ type: 'timer', durationMs: DRAW_MS }] };
  }

  /** Shows the next drawing, or moves on once all have been shown. */
  function nextDrawing(state: State, context: GameContext): GameStep<State> {
    const [artist, ...queue] = state.queue;
    const turn = state.turn + 1;
    if (artist === undefined) {
      const { language, rounds, usedPromptIds, laughTotals } = state;
      if (state.round < rounds) {
        return newRound(context, state.round + 1, turn, {
          language,
          rounds,
          usedPromptIds,
          laughTotals,
        });
      }
      if (Object.keys(laughTotals).length === 0) return { state, effects: [{ type: 'finish' }] };
      return {
        state: { ...state, ...emptyTurn(), stage: 'laughs', turn, artist: null },
        effects: [{ type: 'timer', durationMs: LAUGHS_MS }],
      };
    }
    const participants = context.players.map((player) => player.id);
    return {
      state: {
        ...state,
        ...emptyTurn(),
        stage: 'title',
        turn,
        artist,
        queue,
        participants,
        ideas: dealIdeas(
          state.prompts[artist]![state.language].ideas ?? [],
          people(context.players).flatMap(({ id }) => (id === artist ? [] : [id])),
          context.players.flatMap(({ id, bot }) => (bot && id !== artist ? [id] : [])),
          context.random,
        ),
      },
      effects: [{ type: 'timer', durationMs: TITLE_MS }],
    };
  }

  /** Empty drawings are passed over. */
  function finishDrawing(state: State, context: GameContext): GameStep<State> {
    const drawn = context.players
      .map((player) => player.id)
      .filter((id) => /[^.!]/.test(state.drawings[id] ?? ''));
    return nextDrawing({ ...state, queue: shuffle(drawn, context.random) }, context);
  }

  function isTruth(prompt: Prompt, text: string): boolean {
    return [prompt.en, prompt.de, prompt['pt-BR']].some((each) => nearlySame(each.prompt, text));
  }

  function startGuessing(state: State, context: GameContext): GameStep<State> {
    const prompt = state.prompts[state.artist!]!;
    const lies = context.players.flatMap((player) => {
      if (player.id === state.artist || !state.participants.includes(player.id)) return [];
      const text = state.submitted[player.id] ?? state.drafts[player.id];
      if (text === undefined || isTruth(prompt, text)) return [];
      return [{ playerId: player.id, text }];
    });
    const cards = makeChoices({
      truth: answerText(prompt[state.language].prompt),
      lies,
      decoys: prompt[state.language].decoys.map(answerText),
      random: context.random,
      idPrefix: `t${state.turn}`,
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

  function revealTo(state: State, step: number): GameStep<State> {
    const effects: Effect[] = [];
    const earned = { ...state.earned };
    const award = (playerId: PlayerId, points: number) => {
      earned[playerId] = (earned[playerId] ?? 0) + points;
      effects.push({ type: 'award', playerId, points });
    };
    for (const cardId of state.revealOrder.slice(state.revealStep, step)) {
      const card = state.cards.find((candidate) => candidate.id === cardId)!;
      const pickers = pickedBy(state.picks, cardId);
      if (card.kind === 'truth') {
        for (const id of pickers) award(id, TRUTH_POINTS);
        if (pickers.length > 0) award(state.artist!, pickers.length * TRUTH_POINTS);
      } else if (pickers.length > 0) {
        for (const id of card.authors) award(id, pickers.length * FOOL_POINTS);
      }
    }
    const last = step >= state.revealOrder.length;
    effects.push({ type: 'timer', durationMs: last ? RESULTS_MS : REVEAL_STEP_MS });
    return { state: { ...state, revealStep: step, earned }, effects };
  }

  function next(state: State, context: GameContext, skipped: boolean): GameStep<State> {
    switch (state.stage) {
      case 'draw':
        return finishDrawing(state, context);
      case 'title':
        return startGuessing(state, context);
      case 'guess':
        return startReveal(state);
      case 'reveal': {
        if (state.revealStep < state.revealOrder.length) {
          const step = skipped ? state.revealOrder.length : state.revealStep + 1;
          return revealTo(state, step);
        }
        const laughTotals = addLaughs(state.laughTotals, state.laughs, state.cards);
        return nextDrawing({ ...state, laughTotals }, context);
      }
      case 'laughs':
        return { state, effects: [{ type: 'finish' }] };
    }
  }

  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused) return null;
    const taking = context.players.filter((player) => state.participants.includes(player.id));
    const present = taking.filter((player) => player.connected && player.id !== state.artist);
    if (state.stage === 'draw') {
      // A disconnected artist is waited for until time runs out or the host skips.
      return taking.length > 0 && taking.every((player) => state.done[player.id])
        ? finishDrawing(state, context)
        : null;
    }
    if (present.length === 0) return null;
    if (state.stage === 'title') {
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

  function dropRemoved(state: State, context: GameContext): GameStep<State> {
    const present = new Set(context.players.map((player) => player.id));
    const known = [...state.participants, ...state.queue, ...(state.artist ? [state.artist] : [])];
    if (known.every((id) => present.has(id))) return { state, effects: [] };
    const keep = <Value>(record: Record<PlayerId, Value>) => onlyPlayers(record, present);
    const cards = cardsOfPlayers(state.cards, present);
    const ids = new Set(cards.map((card) => card.id));
    const onTable = (record: Record<PlayerId, string>) =>
      Object.fromEntries(Object.entries(keep(record)).filter(([, id]) => ids.has(id)));
    const revealed = state.revealOrder.slice(0, state.revealStep);
    const changed: State = {
      ...state,
      participants: state.participants.filter((id) => present.has(id)),
      offers: keep(state.offers),
      prompts: keep(state.prompts),
      drawings: keep(state.drawings),
      done: keep(state.done),
      queue: state.queue.filter((id) => present.has(id)),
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
    // A removed artist's drawing goes with them.
    if (changed.artist !== null && !present.has(changed.artist) && !context.paused) {
      return nextDrawing(changed, context);
    }
    return { state: changed, effects: [] };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.turn !== state.turn || !state.participants.includes(playerId)) return ignored;

    if (command.kind === 'choose') {
      const prompt = state.offers[playerId]?.find((offer) => offer.id === command.promptId);
      if (context.paused || state.stage !== 'draw' || state.prompts[playerId] || !prompt) {
        return ignored;
      }
      asked.add(prompt.id);
      return {
        state: {
          ...state,
          prompts: { ...state.prompts, [playerId]: prompt },
          usedPromptIds: [...state.usedPromptIds, prompt.id],
        },
        effects: [],
      };
    }

    if (command.kind === 'part' || command.kind === 'done') {
      // Nothing is drawn before it is chosen what.
      if (state.stage !== 'draw' || state.done[playerId] || !state.prompts[playerId])
        return ignored;
      if (command.kind === 'done') {
        if (context.paused) return ignored;
        const changed = { ...state, done: { ...state.done, [playerId]: true as const } };
        return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
      }
      const have = state.drawings[playerId] ?? '';
      // A gap means a part was lost. The phone sends it again once it sees how much is here.
      if (command.from > have.length) return ignored;
      const drawing = have + command.text.slice(have.length - command.from);
      if (drawing.length > MAX_DRAWING_LENGTH) return ignored;
      return {
        state: { ...state, drawings: { ...state.drawings, [playerId]: drawing } },
        effects: [],
        quiet: true,
      };
    }

    if (playerId === state.artist && command.kind !== 'laugh') return ignored;

    if (command.kind === 'draft' || command.kind === 'title') {
      if (state.stage !== 'title' || state.submitted[playerId] !== undefined) return ignored;
      const cleaned = cleanText(command.text, MAX_TITLE_LENGTH);
      const text = cleaned === null ? '' : answerText(cleaned);
      if (command.kind === 'draft') {
        const drafts = { ...state.drafts };
        if (text === '') delete drafts[playerId];
        else drafts[playerId] = text;
        return { state: { ...state, drafts }, effects: [], quiet: true };
      }
      if (context.paused || text === '') return ignored;
      if (isTruth(state.prompts[state.artist!]!, text)) {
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
    const card = state.cards.find((candidate) => candidate.id === command.cardId);
    if (!card || card.authors.includes(playerId)) return ignored;

    if (command.kind === 'pick') {
      if (state.stage !== 'guess' || state.picks[playerId] !== undefined) return ignored;
      const changed = { ...state, picks: { ...state.picks, [playerId]: card.id } };
      return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
    }

    // One laugh each, once the player has picked. The artist never picks.
    const picked = state.picks[playerId] !== undefined || playerId === state.artist;
    const after = state.stage === 'reveal' || (state.stage === 'guess' && picked);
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
        ? {
            kind: card.kind,
            authors: [...card.authors],
            pickedBy: pickedBy(state.picks, card.id),
          }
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

  function doneIds(state: State): PlayerId[] {
    if (state.stage === 'draw') return Object.keys(state.done);
    if (state.stage === 'title') return Object.keys(state.submitted);
    return state.stage === 'guess' ? Object.keys(state.picks) : [];
  }

  return {
    id: 'thats-not-a-horse',
    length: { choices: [AUTO, 1, 2, 3], standard: AUTO },
    introSteps: ['draw', 'title', 'find', 'score'].map((id) => ({ id, durationMs: 5769 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, turn, text, cardId, from, promptId } = data as Record<string, unknown>;
      if (typeof turn !== 'number') return null;
      if (kind === 'done') return { kind, turn };
      if (kind === 'choose') {
        return typeof promptId === 'string' ? { kind, turn, promptId } : null;
      }
      if (kind === 'pick' || kind === 'laugh') {
        return typeof cardId === 'string' ? { kind, turn, cardId } : null;
      }
      if (typeof text !== 'string') return null;
      if (kind === 'part') {
        const whole = typeof from === 'number' && Number.isInteger(from) && from >= 0;
        if (!whole || text.length > MAX_PART_LENGTH || !isDrawingText(text)) return null;
        return { kind, turn, from, text };
      }
      return kind === 'draft' || kind === 'title' ? { kind, turn, text } : null;
    },

    start: (context) =>
      newRound(context, 1, 1, {
        language: context.language,
        rounds: drawingsEach(context.rounds, context.players.length),
        usedPromptIds: [...asked],
        laughTotals: {},
      }),

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster': {
          const changed = dropRemoved(state, context);
          if (changed.effects.length > 0) return changed;
          return endStageIfAllDone(changed.state, context) ?? changed;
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
      const { turn } = state;
      if (state.stage === 'draw') {
        const chosen = state.prompts[botId];
        const prompt = chosen ?? state.offers[botId]?.[0];
        if (!prompt || state.done[botId]) return [];
        const commands: Command[] = chosen ? [] : [{ kind: 'choose', turn, promptId: prompt.id }];
        const drawing = sketch(prompt.id);
        const have = state.drawings[botId]?.length ?? 0;
        for (let from = have; from < drawing.length; from += MAX_PART_LENGTH) {
          const text = drawing.slice(from, from + MAX_PART_LENGTH);
          commands.push({ kind: 'part', turn, from, text });
        }
        return [...commands, { kind: 'done', turn }];
      }
      if (botId === state.artist) return [];
      if (state.stage === 'title' && state.submitted[botId] === undefined) {
        const prompt = state.prompts[state.artist!]!;
        // The title dealt to it, or else one of the game's own false ones.
        const spare = prompt[state.language].decoys.filter(
          (decoy) => !Object.values(state.submitted).some((other) => nearlySame(other, decoy)),
        );
        const text = [...(state.ideas[botId] ?? []), ...spare].find(
          (title) => !isTruth(prompt, title),
        );
        return text ? [{ kind: 'title', turn, text }] : [];
      }
      if (state.stage === 'guess' && state.picks[botId] === undefined) {
        // At random: it cannot see the drawing.
        const others = state.cards.filter(({ authors }) => !authors.includes(botId));
        const card = others[Math.floor(context.random() * others.length)];
        return card ? [{ kind: 'pick', turn, cardId: card.id }] : [];
      }
      return [];
    },

    screenView(state, context) {
      const showing =
        state.stage === 'title' || state.stage === 'guess' || state.stage === 'reveal';
      return {
        stage: state.stage,
        turn: state.turn,
        round: state.round,
        rounds: state.rounds,
        language: state.language,
        participants: state.participants.filter(
          (id) => id !== state.artist && context.players.some((player) => player.id === id),
        ),
        done: doneIds(state),
        artist: showing ? state.artist : null,
        drawing: showing ? (state.drawings[state.artist!] ?? '') : null,
        cards: state.cards.length ? state.cards.map((card) => shown(state, card)) : [],
        reveal: { step: state.revealStep, totalSteps: state.revealOrder.length },
        funniest: funniest(state),
      };
    },

    playerView(state, playerId) {
      const waiting = !state.participants.includes(playerId);
      const drawing = state.stage === 'draw';
      const prompt = drawing ? state.prompts[playerId] : undefined;
      const artist = state.artist === playerId;
      const guessing = state.stage === 'guess' || state.stage === 'reveal';
      return {
        stage: state.stage,
        turn: state.turn,
        language: state.language,
        waiting,
        offers:
          drawing && !prompt
            ? (state.offers[playerId] ?? []).map((offer) => ({
                id: offer.id,
                prompt: names(offer),
              }))
            : [],
        prompt: prompt ? names(prompt) : null,
        sheet: state.sheet,
        drawing: drawing ? (state.drawings[playerId] ?? '') : '',
        finished: state.done[playerId] === true,
        artist,
        answer: state.submitted[playerId] ?? null,
        ideas:
          state.stage === 'title' && state.submitted[playerId] === undefined
            ? (state.ideas[playerId] ?? [])
            : [],
        refused: state.stage === 'title' && state.refused[playerId] === true,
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

/** A thing to draw, in every language, so that each artist can read it. */
function names(prompt: Prompt): Record<Language, string> {
  return { en: prompt.en.prompt, de: prompt.de.prompt, 'pt-BR': prompt['pt-BR'].prompt };
}
