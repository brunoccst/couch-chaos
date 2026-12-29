import type { ScreenView } from '@couch-chaos/protocol';
import {
  effectsFor as allEffects,
  levelFor as anyLevel,
  musicFor as anyMusic,
} from '../../../web/src/sound/cues.ts';
import { describe, expect, it } from 'vitest';
import type { ScreenGame } from '../src/index.ts';
import { sound } from './sound.ts';

const musicFor = (view: ScreenView) => anyMusic(view, sound);
const levelFor = (view: ScreenView) => anyLevel(view, sound);
const effectsFor = (previous: ScreenView | null, next: ScreenView) =>
  allEffects(previous, next, sound);

const view = (over: Partial<ScreenView> = {}): ScreenView => ({
  phase: 'lobby',
  turn: 0,
  clock: null,
  pause: null,
  pausedBy: null,
  intro: null,
  language: 'en',
  players: [],
  remote: null,
  screenSettings: null,
  rounds: 3,
  roundChoices: [3, 5, 7],
  standings: [],
  canStart: false,
  gamePath: '',
  games: [],
  selectedGame: 'bad-answers',
  library: null,
  game: null,
  joinUrl: null,
  addresses: [],
  selectedAddress: null,
  canControl: true,
  screenCode: null,
  otherScreens: [],
  ...over,
});

const game = (over: Partial<ScreenGame> = {}): ScreenGame => ({
  stage: 'answer',
  round: 1,
  rounds: 3,
  prompt: { en: 'p', de: 'p', 'pt-BR': 'p' },
  participants: ['a', 'b'],
  done: [],
  cards: [],
  reveal: { step: 0, totalSteps: 0 },
  ...over,
});

const playing = (over: Partial<ScreenGame> = {}) => view({ phase: 'playing', game: game(over) });

const card = (id: string, votes: number | null, winner = false) => ({
  id,
  text: id,
  result: votes === null ? null : { author: id, playerId: id, votes, winner },
});

describe('music', () => {
  it('follows the stage and never stops', () => {
    expect(musicFor(view())).toBe('lobby');
    expect(musicFor(view({ phase: 'intro' }))).toBe('intro');
    expect(musicFor(playing({ stage: 'prompt' }))).toBe('answer');
    expect(musicFor(playing())).toBe('answer');
    expect(musicFor(playing({ stage: 'vote' }))).toBe('vote');
    expect(musicFor(playing({ stage: 'results' }))).toBe('vote');
    expect(musicFor(view({ phase: 'final' }))).toBe('final');
    expect(musicFor(view({ phase: 'intro', pause: 'host' }))).toBe('lobby');
  });

  it('plays quietly under the new question, the results and a pause', () => {
    expect(levelFor(playing({ stage: 'prompt' }))).toBe(0.4);
    expect(levelFor(playing())).toBe(1);
    expect(levelFor(playing({ stage: 'results' }))).toBe(0.4);
    expect(levelFor({ ...playing(), pause: 'host' })).toBe(0.25);
  });
});

describe('effects', () => {
  it('plays nothing for the first view, such as after a reload', () => {
    expect(effectsFor(null, playing({ stage: 'results', cards: [card('a', 1, true)] }))).toEqual(
      [],
    );
  });

  it('pops once for each new player, in the sound of their seat', () => {
    const ana = { id: 'a', name: 'Ana', seat: 0, connected: true };
    const ben = { id: 'b', name: 'Ben', seat: 1, connected: true };
    expect(effectsFor(view({ players: [ana] }), view({ players: [ana, ben] }))).toEqual(['pop-2']);
    expect(effectsFor(view({ players: [ana] }), view({ players: [ana] }))).toEqual([]);
  });

  it('marks a new prompt, finished players and the vote', () => {
    expect(effectsFor(view(), playing({ stage: 'prompt' }))).toEqual(['fanfare', 'card-slap']);
    expect(effectsFor(playing(), playing({ done: ['a'] }))).toEqual(['player-done']);
    expect(effectsFor(playing(), playing({ stage: 'vote' }))).toEqual(['card-deal', 'skid']);
    const vote = playing({ stage: 'vote' });
    expect(effectsFor(vote, playing({ stage: 'vote', done: ['a'] }))).toEqual(['ballot-drop']);
  });

  it('turns cards over, then plays a win or a tie', () => {
    const results = (step: number, cards: ScreenGame['cards']) =>
      playing({ stage: 'results', reveal: { step, totalSteps: 2 }, cards });
    const hidden = results(0, [card('a', null), card('b', null)]);
    const first = results(1, [card('a', 0), card('b', null)]);
    expect(effectsFor(hidden, first)).toEqual(['card-turn', 'whistle', 'slam', 'spring', 'birds']);
    expect(effectsFor(first, results(2, [card('a', 0), card('b', 2, true)]))).toEqual([
      'card-turn',
      'vote-land',
      'stretch',
      'win-sting',
    ]);
    expect(effectsFor(hidden, results(2, [card('a', 1, true), card('b', 1, true)]))).toEqual([
      'card-turn',
      'vote-land',
      'stretch',
      'tie-sting',
    ]);
  });

  it('cheers on the final scoreboard', () => {
    expect(effectsFor(playing(), view({ phase: 'final' }))).toEqual(['cheer']);
  });
});
