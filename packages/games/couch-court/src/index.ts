/** Couch Court: two players argue a silly case out loud, with evidence the others invent. */
import {
  cleanText,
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
import LINES from '../../../../content/couch-court/lines.json' with { type: 'json' };
import { MAX_OBJECT_LENGTH, type Content } from './content.ts';
import { TEXTS } from './texts.ts';

export { MAX_OBJECT_LENGTH, parseContent } from './content.ts';
export type { Content, Phrase } from './content.ts';

export const EVIDENCE_MS = 45_000;
export const PREPARE_MS = 15_000;
export const SPEECH_MS = 60_000;
export const VOTE_MS = 25_000;
export const VERDICT_MS = 8000;
export const EXHIBIT_MS = 20_000;
export const CLOSE_MS = 5000;
/** A bot lawyer's pause before its first object, and the time to read each line. */
export const BOT_OPEN_MS = 3000;
export const BOT_LINE_MS = 7000;
/** Shared by the two lawyers according to the votes. */
export const TRIAL_POINTS = 300;
/** For whoever thought of the object the winner found most useful. */
export const EXHIBIT_POINTS = 100;
const EVIDENCE_EACH = 3;

export type Stage =
  'evidence' | 'prepare' | 'prosecution' | 'defence' | 'vote' | 'verdict' | 'exhibit' | 'closed';
export type Side = 'prosecution' | 'defence';
const SIDES: readonly Side[] = ['prosecution', 'defence'];

/** `trial` stops a command that arrives late from counting in the next one. */
export type Command = { trial: number } & (
  | { kind: 'draft'; text: string }
  | { kind: 'object'; text: string }
  /** A lawyer puts one of their objects on the judge's desk. */
  | { kind: 'present'; objectId: string }
  | { kind: 'rest' }
  | { kind: 'vote'; side: Side }
  | { kind: 'exhibit'; objectId: string }
);

export interface Evidence {
  id: string;
  text: string;
  /** Null for one of the game's spare objects. */
  author: PlayerId | null;
  shown: boolean;
  /** What a bot lawyer said about it. */
  line?: string;
}

export interface State {
  stage: Stage;
  trial: number;
  language: Language;
  charge: string;
  usedCharges: string[];
  lawyers: Record<Side, PlayerId>;
  jurors: PlayerId[];
  /** How often each player has been a lawyer. */
  served: Record<PlayerId, number>;
  /** Fixed at the start: who goes first among players who served equally often. */
  order: PlayerId[];
  /** What each lawyer could say. */
  lines: Record<PlayerId, string[]>;
  /** Each juror's own ready-made objects. */
  ideas: Record<PlayerId, string[]>;
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  evidence: Record<Side, Evidence[]>;
  votes: Record<PlayerId, Side>;
  winner: Side | null;
  exhibit: string | null;
}

export interface ShownEvidence {
  id: string;
  text: string;
  /** Only once the verdict is in. */
  author: PlayerId | null;
  /** What a bot lawyer said about it. */
  line?: string;
}

export interface ScreenGame {
  stage: Stage;
  trial: number;
  trials: number;
  language: Language;
  charge: string;
  lawyers: Record<Side, PlayerId>;
  jurors: PlayerId[];
  /** Who has given an object, or voted. Never what. */
  done: PlayerId[];
  /** The objects on the judge's desk. */
  desk: Record<Side, ShownEvidence[]>;
  /** Null until the verdict. */
  votes: Record<Side, number> | null;
  winner: Side | null;
  exhibit: ShownEvidence | null;
}

export interface PlayerGame {
  stage: Stage;
  trial: number;
  trials: number;
  language: Language;
  charge: string;
  waiting: boolean;
  /** Null for a juror. */
  side: Side | null;
  lawyers: Record<Side, string>;
  answer: string | null;
  /** Ready-made objects, while this juror still has to name one. */
  ideas: string[];
  /** A lawyer's own lines to say, before and while speaking. */
  lines: string[];
  /** A lawyer's own objects. */
  evidence: { id: string; text: string; shown: boolean }[];
  vote: Side | null;
  /** True for the winner who picks the most useful object. */
  picks: boolean;
}

export function createCourt(content: Content): GameModule<State, Command, ScreenGame, PlayerGame> {
  /** Charges heard since the app started, so that a second game hears others. */
  const heard = new Set<string>();

  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });
  const inCourt = (state: State, id: PlayerId) =>
    state.jurors.includes(id) || SIDES.some((side) => state.lawyers[side] === id);
  const connected = (context: GameContext) => context.players.filter((player) => player.connected);
  const sideOf = (state: State, id: PlayerId): Side | null =>
    SIDES.find((side) => state.lawyers[side] === id) ?? null;

  /** How many times a player still has to be a lawyer. */
  const owed = (state: State, context: GameContext) =>
    connected(context).reduce(
      (sum, player) => sum + Math.max(0, context.rounds - (state.served[player.id] ?? 0)),
      0,
    );

  /** Deals ideas for objects to jurors, leaving out what others were already offered. */
  function offer(
    language: Language,
    jurors: readonly PlayerId[],
    offered: Record<PlayerId, string[]>,
    context: GameContext,
  ): Record<PlayerId, string[]> {
    const taken = new Set(Object.values(offered).flat());
    const pool = [...content.objects, ...(content.ideas ?? [])]
      .map((object) => object[language])
      .filter((text) => !taken.has(text));
    const bots = new Set(context.players.filter((p) => p.bot).map((p) => p.id));
    return dealIdeas(
      pool,
      jurors.filter((id) => !bots.has(id)),
      jurors.filter((id) => bots.has(id)),
      context.random,
    );
  }

  function newTrial(state: State, context: GameContext): GameStep<State> {
    if (owed(state, context) === 0) return { state, effects: [{ type: 'finish' }] };
    const place = (id: PlayerId) => {
      const at = state.order.indexOf(id);
      return at < 0 ? state.order.length : at;
    };
    const [first, second] = connected(context)
      .map((player) => player.id)
      .sort((a, b) => (state.served[a] ?? 0) - (state.served[b] ?? 0) || place(a) - place(b));
    // The session stops the clock below three players, so this only happens while it stands.
    if (first === undefined || second === undefined) return { state, effects: [], quiet: true };
    // Whoever prosecuted last time they stood here now defends.
    const lawyers =
      (state.served[first] ?? 0) % 2 === 0
        ? { prosecution: first, defence: second }
        : { prosecution: second, defence: first };
    const all = content.charges.map((charge) => charge[state.language]);
    const fresh = all.filter((charge) => !state.usedCharges.includes(charge));
    const pool = fresh.length > 0 ? fresh : all;
    const charge = pool[Math.floor(context.random() * pool.length)]!;
    heard.add(charge);
    const jurors = context.players
      .map((player) => player.id)
      .filter((id) => id !== first && id !== second);
    return {
      state: {
        ...state,
        stage: 'evidence',
        trial: state.trial + 1,
        charge,
        usedCharges: [...state.usedCharges, charge],
        lawyers,
        jurors,
        ideas: offer(state.language, jurors, {}, context),
        lines: dealIdeas(
          LINES[state.language],
          // A bot does not talk.
          context.players
            .filter((p) => !p.bot && (p.id === first || p.id === second))
            .map((p) => p.id),
          [],
          context.random,
        ),
        served: {
          ...state.served,
          [first]: (state.served[first] ?? 0) + 1,
          [second]: (state.served[second] ?? 0) + 1,
        },
        drafts: {},
        submitted: {},
        evidence: { prosecution: [], defence: [] },
        votes: {},
        winner: null,
        exhibit: null,
      },
      effects: [timer(EVIDENCE_MS)],
    };
  }

  /** Deals the jurors' objects to the lawyers, three each, filled up with spares. */
  function prepare(state: State, context: GameContext): GameStep<State> {
    const random = seeded(context.random);
    const given = shuffle(
      state.jurors.flatMap((id) => {
        const text = state.submitted[id] ?? state.drafts[id];
        return text === undefined ? [] : [{ text, author: id as PlayerId | null }];
      }),
      random,
    ).slice(0, EVIDENCE_EACH * 2);
    const taken = new Set(given.map((object) => object.text.toLowerCase()));
    const offered = new Set(Object.values(state.ideas).flat());
    const spares = shuffle(content.objects, random)
      .map((object) => object[state.language])
      .filter((text) => !taken.has(text.toLowerCase()))
      // What the jury was offered comes last, so that a spare gives no idea away.
      .sort((a, b) => Number(offered.has(a)) - Number(offered.has(b)))
      .slice(0, EVIDENCE_EACH * 2 - given.length)
      .map((text) => ({ text, author: null }));
    const evidence: State['evidence'] = { prosecution: [], defence: [] };
    [...given, ...spares].forEach((object, i) => {
      const side = SIDES[i % 2]!;
      evidence[side].push({
        id: `t${state.trial}-${i}`,
        ...object,
        shown: false,
      });
    });
    return { state: { ...state, stage: 'prepare', evidence }, effects: [timer(PREPARE_MS)] };
  }

  const stage = (state: State, next: Stage, durationMs: number): GameStep<State> => ({
    state: { ...state, stage: next },
    effects: [timer(durationMs)],
  });

  function verdict(state: State): GameStep<State> {
    const count = (side: Side) => Object.values(state.votes).filter((vote) => vote === side).length;
    const prosecution = count('prosecution');
    const defence = count('defence');
    const total = prosecution + defence;
    const winner =
      prosecution === defence ? null : prosecution > defence ? 'prosecution' : 'defence';
    const effects: Effect[] = SIDES.flatMap((side) => {
      const points = total === 0 ? 0 : Math.round((TRIAL_POINTS * count(side)) / total);
      return points > 0 ? [{ type: 'award', playerId: state.lawyers[side], points } as const] : [];
    });
    return {
      state: { ...state, stage: 'verdict', winner },
      effects: [...effects, timer(VERDICT_MS)],
    };
  }

  function close(state: State, exhibit: Evidence | null): GameStep<State> {
    const effects: Effect[] = exhibit?.author
      ? [{ type: 'award', playerId: exhibit.author, points: EXHIBIT_POINTS }]
      : [];
    return {
      state: { ...state, stage: 'closed', exhibit: exhibit?.id ?? null },
      effects: [...effects, timer(CLOSE_MS)],
    };
  }

  const botSpeaks = (state: State, side: Side, context: GameContext) =>
    context.players.some((player) => player.id === state.lawyers[side] && player.bot === true);

  /** A lawyer gets the floor. A bot needs only the time it takes to read its lines. */
  const speech = (state: State, side: Side, context: GameContext): GameStep<State> =>
    stage(state, side, botSpeaks(state, side, context) ? BOT_OPEN_MS : SPEECH_MS);

  /** Puts a bot's next object on the desk, with a line about it. */
  function argue(state: State, side: Side, context: GameContext): GameStep<State> {
    const object = state.evidence[side].find((candidate) => !candidate.shown)!;
    // Neither lawyer says the same sentence twice, whatever object it is about.
    const said = new Set(
      SIDES.flatMap((s) => state.evidence[s].map((o) => o.line?.replace(o.text, '{object}'))),
    );
    const fresh = TEXTS[state.language].botLines[side].filter((line) => !said.has(line));
    const from = fresh.length > 0 ? fresh : TEXTS[state.language].botLines[side];
    const line = from[Math.floor(context.random() * from.length)]!.replace('{object}', object.text);
    const desk = state.evidence[side].map((candidate) =>
      candidate.id === object.id ? { ...candidate, shown: true, line } : candidate,
    );
    return {
      state: { ...state, evidence: { ...state.evidence, [side]: desk } },
      effects: [timer(BOT_LINE_MS)],
    };
  }

  /** What a bot does: name an object, vote, or pick the most useful one. Speeches run by time. */
  function botMove(state: State, botId: PlayerId, context: GameContext): Command[] {
    const { trial } = state;
    const side = sideOf(state, botId);
    if (state.stage === 'evidence') {
      if (!state.jurors.includes(botId) || state.submitted[botId] !== undefined) return [];
      // A host's own file may have too few ideas to deal everyone one.
      const spare = content.objects[state.jurors.indexOf(botId) % content.objects.length]!;
      const text = state.ideas[botId]?.[0] ?? spare[state.language];
      return [{ kind: 'object', trial, text }];
    }
    if (state.stage === 'vote') {
      if (!state.jurors.includes(botId) || state.votes[botId] !== undefined) return [];
      // It leans towards whoever showed more objects.
      const shown = (s: Side) => state.evidence[s].filter((object) => object.shown).length;
      const lead = shown('prosecution') - shown('defence');
      const chance = lead === 0 ? 0.5 : lead > 0 ? 0.75 : 0.25;
      return [{ kind: 'vote', trial, side: context.random() < chance ? 'prosecution' : 'defence' }];
    }
    if (state.stage === 'exhibit' && side !== null && side === state.winner) {
      const shown = state.evidence[side].filter((object) => object.shown);
      const from = shown.length > 0 ? shown : state.evidence[side];
      const object = from[Math.floor(context.random() * from.length)];
      return object ? [{ kind: 'exhibit', trial, objectId: object.id }] : [];
    }
    return [];
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'evidence':
        return prepare(state, context);
      case 'prepare':
        return speech(state, 'prosecution', context);
      case 'prosecution':
        return speech(state, 'defence', context);
      case 'defence':
        return stage(state, 'vote', VOTE_MS);
      case 'vote':
        return verdict(state);
      case 'verdict':
        return state.winner ? stage(state, 'exhibit', EXHIBIT_MS) : newTrial(state, context);
      case 'exhibit':
        return close(state, null);
      case 'closed':
        return newTrial(state, context);
    }
  }

  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused) return null;
    const jurors = connected(context).filter((player) => state.jurors.includes(player.id));
    if (jurors.length === 0) return null;
    if (state.stage === 'evidence') {
      return jurors.every((player) => state.submitted[player.id] !== undefined)
        ? prepare(state, context)
        : null;
    }
    if (state.stage === 'vote') {
      return jurors.every((player) => state.votes[player.id] !== undefined) ? verdict(state) : null;
    }
    return null;
  }

  function roster(state: State, context: GameContext): GameStep<State> {
    const there = new Set(context.players.map((player) => player.id));
    // A trial without one of its lawyers is over.
    if (SIDES.some((side) => !there.has(state.lawyers[side]))) return newTrial(state, context);
    const keep = <Value>(record: Record<PlayerId, Value>) =>
      Object.fromEntries(Object.entries(record).filter(([id]) => there.has(id)));
    const stay = (evidence: Evidence[]) =>
      evidence.map((object) =>
        object.author !== null && !there.has(object.author) ? { ...object, author: null } : object,
      );
    // Someone who joins may sit in the jury at once, until it has voted.
    const joined =
      state.stage === 'evidence' || state.stage === 'vote'
        ? [...there].filter((id) => !inCourt(state, id))
        : [];
    const ideas = keep(state.ideas);
    const changed: State = {
      ...state,
      jurors: [...state.jurors.filter((id) => there.has(id)), ...joined],
      // Someone who joins while the jury is naming objects is dealt from what is left.
      ideas:
        state.stage === 'evidence' && joined.length > 0
          ? { ...ideas, ...offer(state.language, joined, ideas, context) }
          : ideas,
      drafts: keep(state.drafts),
      submitted: keep(state.submitted),
      votes: keep(state.votes),
      evidence: {
        prosecution: stay(state.evidence.prosecution),
        defence: stay(state.evidence.defence),
      },
    };
    return endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.trial !== state.trial || !inCourt(state, playerId)) return ignored;
    const juror = state.jurors.includes(playerId);
    const side = sideOf(state, playerId);
    const done = (changed: State) =>
      endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };

    if (command.kind === 'draft' || command.kind === 'object') {
      if (state.stage !== 'evidence' || !juror || state.submitted[playerId] !== undefined) {
        return ignored;
      }
      const text = cleanText(command.text, MAX_OBJECT_LENGTH) ?? '';
      if (command.kind === 'draft') {
        const drafts = { ...state.drafts };
        if (text === '') delete drafts[playerId];
        else drafts[playerId] = text;
        return { state: { ...state, drafts }, effects: [], quiet: true };
      }
      if (context.paused || text === '') return ignored;
      return done({ ...state, submitted: { ...state.submitted, [playerId]: text } });
    }

    if (context.paused) return ignored;
    const speaking = side !== null && state.stage === side;

    if (command.kind === 'present') {
      if (!speaking || !state.evidence[side].some((o) => o.id === command.objectId && !o.shown)) {
        return ignored;
      }
      const shown = state.evidence[side].map((object) =>
        object.id === command.objectId ? { ...object, shown: true } : object,
      );
      return { state: { ...state, evidence: { ...state.evidence, [side]: shown } }, effects: [] };
    }
    if (command.kind === 'rest') return speaking ? next(state, context) : ignored;
    if (command.kind === 'vote') {
      if (state.stage !== 'vote' || !juror || state.votes[playerId] !== undefined) return ignored;
      return done({ ...state, votes: { ...state.votes, [playerId]: command.side } });
    }
    if (state.stage !== 'exhibit' || side === null || side !== state.winner) return ignored;
    const object = state.evidence[side].find((candidate) => candidate.id === command.objectId);
    return object ? close(state, object) : ignored;
  }

  return {
    id: 'couch-court',
    // How often everyone is a lawyer.
    length: { choices: [1, 2], standard: 1 },
    introSteps: ['charge', 'evidence', 'argue', 'vote'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, trial, text, objectId, side } = data as Record<string, unknown>;
      if (typeof trial !== 'number') return null;
      if (kind === 'rest') return { kind, trial };
      if (kind === 'present' || kind === 'exhibit') {
        return typeof objectId === 'string' ? { kind, trial, objectId } : null;
      }
      if (kind === 'vote') {
        return side === 'prosecution' || side === 'defence' ? { kind, trial, side } : null;
      }
      if (kind !== 'draft' && kind !== 'object') return null;
      return typeof text === 'string' ? { kind, trial, text } : null;
    },

    start(context) {
      const ids = context.players.map((player) => player.id);
      const empty: State = {
        stage: 'evidence',
        trial: 0,
        language: context.language,
        charge: '',
        usedCharges: [...heard],
        lawyers: { prosecution: '', defence: '' },
        jurors: [],
        served: {},
        order: shuffle(ids, context.random),
        ideas: {},
        lines: {},
        drafts: {},
        submitted: {},
        evidence: { prosecution: [], defence: [] },
        votes: {},
        winner: null,
        exhibit: null,
      };
      return newTrial(empty, context);
    },

    handle(state, event, context) {
      switch (event.type) {
        case 'command':
          return handleCommand(state, event.playerId, event.command, context);
        case 'roster':
          return roster(state, context);
        case 'timeout': {
          const speaking = SIDES.find((side) => side === state.stage);
          return speaking &&
            botSpeaks(state, speaking, context) &&
            state.evidence[speaking].some((object) => !object.shown)
            ? argue(state, speaking, context)
            : next(state, context);
        }
        case 'skip':
          return next(state, context);
      }
    },

    nobodyBusy: (state, context) =>
      state.stage === 'verdict' ||
      state.stage === 'closed' ||
      SIDES.some((side) => state.stage === side && botSpeaks(state, side, context)),

    botMove,

    screenView(state, context) {
      const judged = ['verdict', 'exhibit', 'closed'].includes(state.stage);
      const shown = (object: Evidence): ShownEvidence => ({
        id: object.id,
        text: object.text,
        author: judged ? object.author : null,
        ...(object.line !== undefined && { line: object.line }),
      });
      const desk = (side: Side) =>
        state.evidence[side].filter((object) => object.shown || judged).map(shown);
      const count = (side: Side) =>
        Object.values(state.votes).filter((vote) => vote === side).length;
      const exhibit = SIDES.flatMap((side) => state.evidence[side]).find(
        (object) => object.id === state.exhibit,
      );
      return {
        stage: state.stage,
        trial: state.trial,
        trials: state.trial + Math.ceil(owed(state, context) / 2),
        language: state.language,
        charge: state.charge,
        lawyers: state.lawyers,
        jurors: [...state.jurors],
        done:
          state.stage === 'evidence'
            ? Object.keys(state.submitted)
            : state.stage === 'vote'
              ? Object.keys(state.votes)
              : [],
        desk: { prosecution: desk('prosecution'), defence: desk('defence') },
        votes: judged ? { prosecution: count('prosecution'), defence: count('defence') } : null,
        winner: judged ? state.winner : null,
        exhibit: exhibit ? shown(exhibit) : null,
      };
    },

    playerView(state, playerId, context) {
      const side = sideOf(state, playerId);
      const name = (id: PlayerId) => context.players.find((player) => player.id === id)?.name ?? '';
      return {
        stage: state.stage,
        trial: state.trial,
        trials: state.trial + Math.ceil(owed(state, context) / 2),
        language: state.language,
        charge: state.charge,
        waiting: !inCourt(state, playerId),
        side,
        lawyers: {
          prosecution: name(state.lawyers.prosecution),
          defence: name(state.lawyers.defence),
        },
        answer: state.submitted[playerId] ?? null,
        ideas:
          state.stage === 'evidence' && state.submitted[playerId] === undefined
            ? (state.ideas[playerId] ?? [])
            : [],
        lines:
          side && (state.stage === 'prepare' || state.stage === side)
            ? (state.lines[playerId] ?? [])
            : [],
        evidence: side
          ? state.evidence[side].map(({ id, text, shown }) => ({ id, text, shown }))
          : [],
        vote: state.votes[playerId] ?? null,
        picks: state.stage === 'exhibit' && side !== null && side === state.winner,
      };
    },
  };
}
