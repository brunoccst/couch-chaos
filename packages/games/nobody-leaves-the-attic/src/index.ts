/** Nobody Leaves the Attic: write a horror story together, and try to stay in it. */
import {
  cleanText,
  comparable,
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
import { CHAPTERS, type Content, type Opening } from './content.ts';
import { TEXTS } from './texts.ts';

export { CHAPTERS, parseContent } from './content.ts';
export type { Content, Opening, Word } from './content.ts';

export const MAX_LINE_LENGTH = 120;
export const HAUNT_MS = 20_000;
export const WRITE_MS = 90_000;
export const VOTE_MS = 45_000;
export const RESULT_MS = 8000;
export const CATCH_MS = 20_000;
export const CAUGHT_MS = 5000;
export const STORY_STEP_MS = 7000;
export const VOTE_POINTS = 100;
export const ALIVE_POINTS = 200;
const WORD_CHOICES = 4;

export type Stage = 'haunt' | 'write' | 'vote' | 'result' | 'catch' | 'caught' | 'story';

/** `chapter` stops a command that arrives late from counting in the next one. */
export type Command = { chapter: number } & (
  | { kind: 'word'; word: string }
  /** What is typed so far. Used if time runs out. */
  | { kind: 'draft'; text: string }
  | { kind: 'line'; text: string }
  | { kind: 'vote'; lineId: string }
  | { kind: 'catch'; playerId: PlayerId }
);

export interface Line {
  id: string;
  text: string;
  author: PlayerId;
}

export interface State {
  stage: Stage;
  chapter: number;
  /** The story stays in this language for the whole game. */
  language: Language;
  opening: Opening;
  /** The lines that won, with the words their chapter started with. */
  story: { start: string; line: string; author: PlayerId }[];
  /** Who was there when the chapter started. Later joiners wait. */
  participants: PlayerId[];
  ghosts: PlayerId[];
  wordChoices: string[];
  wordVotes: Record<PlayerId, string>;
  /** The word the living have to use in this chapter. */
  word: string | null;
  usedWords: string[];
  /** Each player's own ready-made lines, without the ghosts' word. */
  ideas: Record<PlayerId, string[]>;
  drafts: Record<PlayerId, string>;
  submitted: Record<PlayerId, string>;
  /** Living players whose last line lacked the word. */
  refused: Record<PlayerId, true>;
  lines: Line[];
  votes: Record<PlayerId, string>;
  winner: string | null;
  catcher: PlayerId | null;
  caught: PlayerId | null;
  revived: PlayerId | null;
  /** Lines of the story shown in the playback, the opening included. */
  storyStep: number;
}

export interface ShownLine {
  id: string;
  text: string;
  /** Null until the votes are counted. */
  result: { author: PlayerId; voters: PlayerId[] } | null;
}

export interface ScreenGame {
  stage: Stage;
  chapter: number;
  chapters: number;
  language: Language;
  opening: string;
  /** The finished lines, oldest first. During the playback only those shown so far. */
  story: { start: string; line: string }[];
  chapterStart: string;
  ghosts: PlayerId[];
  word: string | null;
  participants: PlayerId[];
  /** Who has chosen, written or voted. Never what. */
  done: PlayerId[];
  lines: ShownLine[];
  winner: string | null;
  catcher: PlayerId | null;
  caught: PlayerId | null;
  revived: PlayerId | null;
  storyStep: number;
  storyLength: number;
}

export interface PlayerGame {
  stage: Stage;
  chapter: number;
  chapters: number;
  language: Language;
  /** True for a player who joined after the chapter started. */
  waiting: boolean;
  ghost: boolean;
  /** What the story last said, to write on from. */
  before: string;
  chapterStart: string;
  /** Only for a ghost while the word is chosen. */
  wordChoices: string[];
  wordPick: string | null;
  word: string | null;
  answer: string | null;
  refused: boolean;
  /** Ready-made lines, while this player still has to write. */
  ideas: string[];
  choices: { id: string; text: string; own: boolean }[];
  vote: string | null;
  /** Only for the winner who may catch someone. */
  targets: { id: PlayerId; name: string }[];
}

/** A line has to hold the word, whatever its capitals and accents. */
export function usesWord(line: string, word: string): boolean {
  return comparable(line).includes(comparable(word));
}

export function createAttic(content: Content): GameModule<State, Command, ScreenGame, PlayerGame> {
  /** Openings told since the app started, so that a second game tells another. */
  const told = new Set<string>();

  const present = (state: State, context: GameContext) =>
    context.players.filter((player) => player.connected && state.participants.includes(player.id));
  const living = (state: State, ids: readonly PlayerId[]) =>
    ids.filter((id) => !state.ghosts.includes(id));
  const timer = (durationMs: number): Effect => ({ type: 'timer', durationMs });
  const any = <Item>(items: readonly Item[], random: () => number): Item =>
    items[Math.floor(random() * items.length)]!;

  function newChapter(state: State, context: GameContext, chapter: number): GameStep<State> {
    const next: State = {
      ...state,
      chapter,
      participants: context.players.map((player) => player.id),
      wordChoices: [],
      wordVotes: {},
      word: null,
      ideas: {},
      drafts: {},
      submitted: {},
      refused: {},
      lines: [],
      votes: {},
      winner: null,
      catcher: null,
      caught: null,
      revived: null,
    };
    if (!present(next, context).some((player) => next.ghosts.includes(player.id))) {
      return startWriting(next, context);
    }
    const words = content.words.map((word) => word[next.language]);
    const fresh = words.filter((word) => !next.usedWords.includes(word));
    const wordChoices = shuffle(
      fresh.length >= WORD_CHOICES ? fresh : words,
      seeded(context.random),
    ).slice(0, WORD_CHOICES);
    return { state: { ...next, stage: 'haunt', wordChoices }, effects: [timer(HAUNT_MS)] };
  }

  function startWriting(state: State, context: GameContext): GameStep<State> {
    const here = context.players.filter((player) => state.participants.includes(player.id));
    const ideas = dealIdeas(
      state.opening[state.language].ideas?.[state.chapter - 1] ?? [],
      here.filter((player) => !player.bot).map((player) => player.id),
      here.filter((player) => player.bot).map((player) => player.id),
      context.random,
    );
    return { state: { ...state, stage: 'write', ideas }, effects: [timer(WRITE_MS)] };
  }

  /** A player's ready-made lines. The living get the ghosts' word worked in. */
  function ideasFor(state: State, playerId: PlayerId): string[] {
    const hand = state.ideas[playerId] ?? [];
    if (state.word === null || state.ghosts.includes(playerId)) return hand;
    const whisper = TEXTS[state.language].whisper.replace('{word}', state.word);
    return hand.map((idea) => `${idea} ${whisper}`);
  }

  function chooseWord(state: State, context: GameContext): GameStep<State> {
    const count = (word: string) =>
      Object.values(state.wordVotes).filter((vote) => vote === word).length;
    const most = Math.max(...state.wordChoices.map(count));
    const word = any(
      state.wordChoices.filter((choice) => count(choice) === most),
      context.random,
    );
    return startWriting({ ...state, word, usedWords: [...state.usedWords, word] }, context);
  }

  /** Who can vote: everyone present who has a line of someone else to vote for. */
  const voters = (state: State, context: GameContext) =>
    present(state, context).filter((player) =>
      state.lines.some((line) => line.author !== player.id),
    );

  function startVoting(state: State, context: GameContext): GameStep<State> {
    const lines = shuffle(
      context.players.flatMap((player) => {
        if (!state.participants.includes(player.id)) return [];
        let text = state.submitted[player.id];
        if (text === undefined) {
          text = state.drafts[player.id];
          // A half-typed line without the word does not count for the living.
          const must = state.word !== null && !state.ghosts.includes(player.id);
          if (text !== undefined && must && !usesWord(text, state.word!)) text = undefined;
        }
        return text === undefined ? [] : [{ text, author: player.id }];
      }),
      context.random,
    ).map((line, i) => ({ id: `c${state.chapter}-${i}`, ...line }));
    const next: State = { ...state, lines };
    if (lines.length === 0) return afterChapter(next, context);
    if (lines.length === 1) return count(next, context);
    return { state: { ...next, stage: 'vote' }, effects: [timer(VOTE_MS)] };
  }

  /** Counts the votes, pays the authors and adds the winning line to the story. */
  function count(state: State, context: GameContext): GameStep<State> {
    const votesFor = (id: string) =>
      Object.values(state.votes).filter((vote) => vote === id).length;
    const effects: Effect[] = state.lines.flatMap((line) => {
      const points = votesFor(line.id) * VOTE_POINTS;
      return points > 0 ? [{ type: 'award', playerId: line.author, points } as const] : [];
    });
    const most = Math.max(...state.lines.map((line) => votesFor(line.id)));
    const winner = any(
      state.lines.filter((line) => votesFor(line.id) === most),
      context.random,
    );
    const ghost = state.ghosts.includes(winner.author);
    return {
      state: {
        ...state,
        stage: 'result',
        winner: winner.id,
        catcher: ghost ? null : winner.author,
        revived: ghost ? winner.author : null,
        ghosts: ghost ? state.ghosts.filter((id) => id !== winner.author) : state.ghosts,
        story: [
          ...state.story,
          {
            start: state.opening[state.language].chapters[state.chapter - 1]!,
            line: winner.text,
            author: winner.author,
          },
        ],
      },
      effects: [...effects, timer(RESULT_MS)],
    };
  }

  const targets = (state: State, context: GameContext) =>
    living(
      state,
      context.players.map((player) => player.id),
    ).filter((id) => id !== state.catcher && state.participants.includes(id));

  function catchPlayer(state: State, id: PlayerId): GameStep<State> {
    return {
      state: { ...state, stage: 'caught', caught: id, ghosts: [...state.ghosts, id] },
      effects: [timer(CAUGHT_MS)],
    };
  }

  function afterChapter(state: State, context: GameContext): GameStep<State> {
    if (state.chapter < context.rounds) return newChapter(state, context, state.chapter + 1);
    const survivors = living(
      state,
      context.players.map((player) => player.id),
    );
    return {
      state: { ...state, stage: 'story', storyStep: 1 },
      effects: [
        ...survivors.map(
          (playerId) => ({ type: 'award', playerId, points: ALIVE_POINTS }) as const,
        ),
        timer(STORY_STEP_MS),
      ],
    };
  }

  function next(state: State, context: GameContext): GameStep<State> {
    switch (state.stage) {
      case 'haunt':
        return chooseWord(state, context);
      case 'write':
        return startVoting(state, context);
      case 'vote':
        return count(state, context);
      case 'result':
        return state.catcher !== null && targets(state, context).length > 0
          ? { state: { ...state, stage: 'catch' }, effects: [timer(CATCH_MS)] }
          : afterChapter(state, context);
      case 'catch': {
        const from = targets(state, context);
        return from.length > 0
          ? catchPlayer(state, any(from, context.random))
          : afterChapter(state, context);
      }
      case 'caught':
        return afterChapter(state, context);
      case 'story':
        return state.storyStep <= state.story.length
          ? {
              state: { ...state, storyStep: state.storyStep + 1 },
              effects: [timer(STORY_STEP_MS)],
            }
          : { state, effects: [{ type: 'finish' }] };
    }
  }

  /** Moves on early once everyone expected to act has done so. */
  function endStageIfAllDone(state: State, context: GameContext): GameStep<State> | null {
    if (context.paused) return null;
    const here = present(state, context);
    if (here.length === 0) return null;
    if (state.stage === 'haunt') {
      const ghosts = here.filter((player) => state.ghosts.includes(player.id));
      return ghosts.every((player) => state.wordVotes[player.id] !== undefined)
        ? chooseWord(state, context)
        : null;
    }
    if (state.stage === 'write') {
      return here.every((player) => state.submitted[player.id] !== undefined)
        ? startVoting(state, context)
        : null;
    }
    if (state.stage === 'vote') {
      return voters(state, context).every((player) => state.votes[player.id] !== undefined)
        ? count(state, context)
        : null;
    }
    return null;
  }

  /** Forgets everything belonging to players who were removed, except their story lines. */
  function dropRemoved(state: State, context: GameContext): State {
    const there = new Set(context.players.map((player) => player.id));
    if (state.participants.every((id) => there.has(id))) return state;
    const keep = <Value>(record: Record<PlayerId, Value>) =>
      Object.fromEntries(Object.entries(record).filter(([id]) => there.has(id)));
    const still = (id: PlayerId | null) => (id !== null && there.has(id) ? id : null);
    const lines = state.lines.filter((line) => there.has(line.author));
    const ids = new Set(lines.map((line) => line.id));
    return {
      ...state,
      participants: state.participants.filter((id) => there.has(id)),
      ghosts: state.ghosts.filter((id) => there.has(id)),
      wordVotes: keep(state.wordVotes),
      ideas: keep(state.ideas),
      drafts: keep(state.drafts),
      submitted: keep(state.submitted),
      refused: keep(state.refused),
      // A winning line stays readable after its author has left.
      lines: state.stage === 'vote' ? lines : state.lines,
      votes: Object.fromEntries(Object.entries(keep(state.votes)).filter(([, id]) => ids.has(id))),
      catcher: still(state.catcher),
      caught: still(state.caught),
      revived: still(state.revived),
    };
  }

  function handleCommand(
    state: State,
    playerId: PlayerId,
    command: Command,
    context: GameContext,
  ): GameStep<State> {
    const ignored: GameStep<State> = { state, effects: [], quiet: true };
    if (command.chapter !== state.chapter || !state.participants.includes(playerId)) {
      return ignored;
    }
    const done = (changed: State) =>
      endStageIfAllDone(changed, context) ?? { state: changed, effects: [] };

    if (command.kind === 'draft' || command.kind === 'line') {
      if (state.stage !== 'write' || state.submitted[playerId] !== undefined) return ignored;
      const text = cleanText(command.text, MAX_LINE_LENGTH) ?? '';
      if (command.kind === 'draft') {
        const drafts = { ...state.drafts };
        if (text === '') delete drafts[playerId];
        else drafts[playerId] = text;
        return { state: { ...state, drafts }, effects: [], quiet: true };
      }
      if (context.paused || text === '') return ignored;
      const must = state.word !== null && !state.ghosts.includes(playerId);
      if (must && !usesWord(text, state.word!)) {
        return {
          state: { ...state, refused: { ...state.refused, [playerId]: true } },
          effects: [],
        };
      }
      const refused = { ...state.refused };
      delete refused[playerId];
      return done({ ...state, refused, submitted: { ...state.submitted, [playerId]: text } });
    }

    if (context.paused) return ignored;

    if (command.kind === 'word') {
      if (state.stage !== 'haunt' || !state.ghosts.includes(playerId)) return ignored;
      if (!state.wordChoices.includes(command.word)) return ignored;
      return done({ ...state, wordVotes: { ...state.wordVotes, [playerId]: command.word } });
    }

    if (command.kind === 'vote') {
      const line = state.lines.find((candidate) => candidate.id === command.lineId);
      if (state.stage !== 'vote' || !line || line.author === playerId) return ignored;
      if (state.votes[playerId] !== undefined) return ignored;
      return done({ ...state, votes: { ...state.votes, [playerId]: line.id } });
    }

    if (state.stage !== 'catch' || playerId !== state.catcher) return ignored;
    if (!targets(state, context).includes(command.playerId)) return ignored;
    return catchPlayer(state, command.playerId);
  }

  /** Haunts, writes, votes and catches, with nothing its phone would not show. */
  function botMove(state: State, botId: PlayerId, context: GameContext): Command[] {
    const { chapter } = state;
    if (!state.participants.includes(botId)) return [];
    switch (state.stage) {
      case 'haunt':
        return state.ghosts.includes(botId) && state.wordVotes[botId] === undefined
          ? [{ kind: 'word', chapter, word: any(state.wordChoices, context.random) }]
          : [];
      case 'write': {
        if (state.submitted[botId] !== undefined) return [];
        const must = state.word !== null && !state.ghosts.includes(botId) ? state.word : null;
        const texts = TEXTS[state.language];
        // A host's own stories may come without ready-made lines.
        const spare =
          must === null
            ? texts.botLines[state.participants.indexOf(botId) % texts.botLines.length]!
            : texts.whisper.replace('{word}', must);
        // A line too long to keep the word is refused, so the word then goes alone.
        const text = state.refused[botId] ? spare : (ideasFor(state, botId)[0] ?? spare);
        return [{ kind: 'line', chapter, text }];
      }
      case 'vote': {
        if (state.votes[botId] !== undefined) return [];
        const others = state.lines.filter((line) => line.author !== botId);
        return others.length > 0
          ? [{ kind: 'vote', chapter, lineId: any(others, context.random).id }]
          : [];
      }
      case 'catch': {
        if (state.catcher !== botId) return [];
        const from = targets(state, context);
        return from.length > 0
          ? [{ kind: 'catch', chapter, playerId: any(from, context.random) }]
          : [];
      }
      default:
        return [];
    }
  }

  return {
    id: 'nobody-leaves-the-attic',
    length: { choices: [3, CHAPTERS], standard: CHAPTERS },
    introSteps: ['write', 'catch', 'ghost', 'end'].map((id) => ({ id, durationMs: 6000 })),

    parseCommand(data) {
      if (typeof data !== 'object' || data === null) return null;
      const { kind, chapter, word, text, lineId, playerId } = data as Record<string, unknown>;
      if (typeof chapter !== 'number') return null;
      if (kind === 'word') return typeof word === 'string' ? { kind, chapter, word } : null;
      if (kind === 'vote') return typeof lineId === 'string' ? { kind, chapter, lineId } : null;
      if (kind === 'catch') {
        return typeof playerId === 'string' ? { kind, chapter, playerId } : null;
      }
      if (kind !== 'draft' && kind !== 'line') return null;
      return typeof text === 'string' ? { kind, chapter, text } : null;
    },

    start(context) {
      const fresh = content.openings.filter((opening) => !told.has(opening.id));
      const opening = any(fresh.length > 0 ? fresh : content.openings, context.random);
      told.add(opening.id);
      const empty: State = {
        stage: 'write',
        chapter: 1,
        language: context.language,
        opening,
        story: [],
        participants: [],
        ghosts: [],
        wordChoices: [],
        wordVotes: {},
        word: null,
        usedWords: [],
        ideas: {},
        drafts: {},
        submitted: {},
        refused: {},
        lines: [],
        votes: {},
        winner: null,
        catcher: null,
        caught: null,
        revived: null,
        storyStep: 0,
      };
      return newChapter(empty, context, 1);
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

    nobodyBusy: (state) =>
      state.stage === 'result' || state.stage === 'caught' || state.stage === 'story',

    botMove,

    screenView(state, context) {
      const text = state.opening[state.language];
      const counted = state.stage === 'result';
      const acted =
        state.stage === 'haunt'
          ? state.wordVotes
          : state.stage === 'write'
            ? state.submitted
            : state.stage === 'vote'
              ? state.votes
              : {};
      const playback = state.stage === 'story';
      return {
        stage: state.stage,
        chapter: state.chapter,
        chapters: context.rounds,
        language: state.language,
        opening: text.opening,
        story: (playback ? state.story.slice(0, state.storyStep - 1) : state.story).map(
          ({ start, line }) => ({ start, line }),
        ),
        chapterStart: text.chapters[state.chapter - 1]!,
        ghosts: [...state.ghosts],
        word: state.stage === 'write' || state.stage === 'vote' ? state.word : null,
        participants: [...state.participants],
        done: Object.keys(acted),
        lines:
          state.stage === 'vote' || counted
            ? state.lines.map((line) => ({
                id: line.id,
                text: line.text,
                result: counted
                  ? {
                      author: line.author,
                      voters: Object.keys(state.votes).filter((id) => state.votes[id] === line.id),
                    }
                  : null,
              }))
            : [],
        winner: counted ? state.winner : null,
        catcher: state.stage === 'catch' || state.stage === 'caught' ? state.catcher : null,
        caught: state.stage === 'caught' ? state.caught : null,
        revived: counted ? state.revived : null,
        storyStep: state.storyStep,
        storyLength: state.story.length + 1,
      };
    },

    playerView(state, playerId, context) {
      const text = state.opening[state.language];
      const waiting = !state.participants.includes(playerId);
      const ghost = state.ghosts.includes(playerId);
      const haunting = state.stage === 'haunt' && ghost && !waiting;
      const catching = state.stage === 'catch' && state.catcher === playerId;
      return {
        stage: state.stage,
        chapter: state.chapter,
        chapters: context.rounds,
        language: state.language,
        waiting,
        ghost,
        before: state.story.at(-1)?.line ?? text.opening,
        chapterStart: text.chapters[state.chapter - 1]!,
        wordChoices: haunting ? [...state.wordChoices] : [],
        wordPick: state.wordVotes[playerId] ?? null,
        word: state.stage === 'write' ? state.word : null,
        answer: state.submitted[playerId] ?? null,
        refused: state.stage === 'write' && state.refused[playerId] === true,
        ideas:
          state.stage === 'write' && state.submitted[playerId] === undefined
            ? ideasFor(state, playerId)
            : [],
        choices:
          state.stage === 'vote' && !waiting
            ? state.lines.map(({ id, text: line, author }) => ({
                id,
                text: line,
                own: author === playerId,
              }))
            : [],
        vote: state.votes[playerId] ?? null,
        targets: catching
          ? targets(state, context).map((id) => ({
              id,
              name: context.players.find((player) => player.id === id)!.name,
            }))
          : [],
      };
    },
  };
}
