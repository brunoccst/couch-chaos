/**
 * It Was Straight a Minute Ago: ska on a building site. A guitar chops between the beats, the
 * horns answer one another, and hammers join in on the off moments.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/it-was-straight-a-minute-ago';
const W = song(148, 4);
const SECTION = 4;

/** One chord to a bar: the four walking bass notes, then the three the guitar chops, in F. */
const CHORDS: [string, string][] = [
  ['F2 A2 C3 A2', 'A4 C5 F5'],
  ['A#2 D3 F3 D3', 'A#4 D5 F5'],
  ['F2 A2 C3 A2', 'A4 C5 F5'],
  ['C2 E2 G2 A#2', 'G4 A#4 E5'],
  ['D2 F2 A2 F2', 'A4 D5 F5'],
  ['A#2 D3 F3 D3', 'A#4 D5 F5'],
  ['G2 A#2 D3 A#2', 'A#4 D5 G5'],
  ['C2 E2 G2 E2', 'G4 C5 E5'],
];

const TUNE = [
  'C5:0.5 F5:0.5 -:0.5 A5:1 G5:0.5 F5:1',
  'D5:1 F5:1 -:0.5 D5:0.5 F5:1',
  'C5:0.5 F5:0.5 -:0.5 A5:1 C6:0.5 A5:1',
  'G5:1.5 E5:0.5 C5:1 -:1',
  'A5:0.5 A5:0.5 -:0.5 F5:1 D5:0.5 F5:1',
  'A#5:1 A5:0.5 F5:0.5 D5:2',
  'G5:0.5 -:0.5 G5:0.5 A5:0.5 A#5:1 D5:1',
  'E5:0.5 F5:0.5 G5:1 C5:1 -:1',
];

const at = (i: number) => CHORDS[i % CHORDS.length]!;

/** The guitar on every "and", and the bass walking underneath. */
const skank = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar) => {
      const [walk, chord] = at(bar);
      return [
        ...walk
          .split(' ')
          .map((name, i) => W.at('bass', bar, i, { name, beats: 0.9, volume: 0.62 * volume })),
        ...[0.5, 1.5, 2.5, 3.5].flatMap((beat) =>
          chord
            .split(' ')
            .map((name) =>
              W.at('uke', bar, beat, { name, beats: 0.25, volume: 0.15 * volume, pan: -0.3 }),
            ),
        ),
      ];
    },
    from,
  );

const drums = (from: number, count: number, volume: number, busy = false): Note[] =>
  W.bars(
    count,
    (bar) => [
      W.at('kick', bar, 0, { volume: 0.35 * volume }),
      W.at('kick', bar, 2, { volume: 0.3 * volume }),
      W.at('snare', bar, 1, { volume: 0.2 * volume }),
      W.at('snare', bar, 3, { volume: 0.22 * volume }),
      ...(busy ? [0.5, 1.5, 2.5, 3.5] : [1.5, 3.5]).map((beat) =>
        W.at('hat', bar, beat, { volume: 0.1 * volume, pan: 0.3 }),
      ),
    ],
    from,
  );

/** Hammers: two knocks at the end of every other bar, and three at the end of a section. */
const hammers = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar, i) =>
      (i % 4 === 3 ? [2.5, 3, 3.5] : i % 2 === 1 ? [3, 3.5] : []).map((beat, n) =>
        W.at('block', bar, beat, {
          name: n === 0 ? 'A5' : 'E5',
          volume: 0.24 * volume,
          pan: 0.4,
        }),
      ),
    from,
  );

const horns = (from: number, count: number, volume: number, who = 'trumpet' as const): Note[] =>
  W.tune(who, [...TUNE, ...TUNE, ...TUNE].slice(0, count), volume, { from, gap: 0.8 }).map((n) => ({
    ...n,
    soft: true,
  }));

const low = (from: number, count: number, volume: number): Note[] =>
  W.tune('trombone', [...TUNE, ...TUNE, ...TUNE].slice(0, count), volume, {
    from,
    gap: 0.85,
    octave: -1,
  });

const vibes = (from: number, count: number, volume: number): Note[] =>
  W.tune('vibes', [...TUNE, ...TUNE, ...TUNE].slice(0, count), volume, { from, octave: 0 });

/** While everyone picks: three sections with another instrument in front. */
const work = (): Note[] => [
  ...skank(0, 6 * SECTION, 0.95),
  ...drums(0, 6 * SECTION, 0.85),
  ...hammers(0, 6 * SECTION, 0.9),
  ...horns(0, 2 * SECTION, 0.16),
  ...low(2 * SECTION, 2 * SECTION, 0.24),
  ...vibes(4 * SECTION, 2 * SECTION, 0.16),
];

/** While people talk and watch: the same, more gently. */
const rest = (): Note[] => [
  ...skank(0, 4 * SECTION, 0.75),
  ...drums(0, 4 * SECTION, 0.5),
  ...hammers(0, 4 * SECTION, 0.45),
  ...vibes(SECTION, 2 * SECTION, 0.14),
];

const final = (): Note[] => [
  ...skank(0, 6 * SECTION, 1),
  ...drums(0, 6 * SECTION, 1, true),
  ...hammers(0, 6 * SECTION, 1),
  ...horns(0, 6 * SECTION, 0.2),
  ...low(2 * SECTION, 4 * SECTION, 0.18),
];

/** One part joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 4;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((each) => each.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  const bars = 4 * INTRO_STEP_BARS;
  return [
    ...from(0, skank(0, bars, 0.85)),
    ...from(1, drums(0, bars, 0.8)),
    ...from(2, hammers(0, bars, 1)),
    ...from(3, horns(0, bars, 0.15)),
  ];
};

const knocks = (times: number[], name = 'D5'): Note[] =>
  times.map((time, i) => note('block', time, name, 0.15, 0.9 - i * 0.08));

const EFFECTS: Record<string, Effect> = {
  /* A new tower: three hammer blows. */
  'card-slap': { seconds: 0.9, notes: [...knocks([0, 0.18, 0.36]), note('thud', 0.36, 'C2', 0.3)] },
  'card-deal': { seconds: 0.6, level: 0.55, notes: knocks([0, 0.12], 'A5') },
  /* Someone has picked: one tap of a hammer. */
  'player-done': { seconds: 0.5, level: 0.5, notes: knocks([0], 'E6') },
  'ballot-drop': { seconds: 0.5, level: 0.5, notes: knocks([0], 'E6') },
  /* Everything lands at once. */
  'drum-roll': {
    seconds: 1.1,
    notes: [
      note('whistle', 0, 'A5', 0.25, 0.3, 'D6'),
      ...[0.3, 0.42, 0.52].map((time) => note('thud', time, 'C2', 0.25, 0.9)),
      ...knocks([0.32, 0.46], 'A4'),
    ],
  },
  /* The tower creaks. */
  creak: {
    seconds: 1.4,
    level: 0.6,
    notes: [note('squeak', 0.5, 'D4', 0.35, 0.5, 'G4'), note('squeak', 0.9, 'G4', 0.4, 0.5, 'C4')],
  },
  /* Down it comes. */
  fanfare: {
    seconds: 2.2,
    level: 0.85,
    notes: [
      note('trombone', 0.4, 'F2', 0.9, 0.8, 'F3'),
      note('crash', 0.9, 'C4', 0.8, 0.55),
      ...[0.9, 1.02, 1.17, 1.35, 1.58].map((time, i) =>
        note('thud', time, 'C2', 0.25, 1 - i * 0.12),
      ),
      ...knocks([0.95, 1.1, 1.24, 1.46], 'G4'),
    ],
  },
  'win-sting': {
    seconds: 2,
    notes: [
      ...['C5', 'F5', 'A5'].map((name, i) => ({
        ...note('trumpet', i * 0.14, name, 0.2, 0.5),
        soft: true,
      })),
      ...['F4', 'A4', 'C5', 'F5'].map((name) => ({
        ...note('trumpet', 0.48, name, 0.9, 0.35),
        soft: true,
      })),
      ...knocks([0.48, 0.62]),
    ],
  },
  'sad-sting': {
    seconds: 2.4,
    notes: [
      note('trombone', 0, 'C3', 0.4, 0.8),
      note('trombone', 0.45, 'B2', 0.4, 0.8),
      note('trombone', 0.9, 'A#2', 1.1, 0.85, 'A2'),
      note('thud', 1.9, 'C2', 0.3, 0.8),
    ],
  },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('block', 0, 'C5', 0.1)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.2, 0.5)] },
};

const targets = { 'site-intro': -19, 'site-write': -20, 'site-guess': -22, 'site-final': -18 };

export const site: GameScore = {
  pack,
  bpm: 148,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue('site-intro', pack, intro(), targets['site-intro'], 71, 16 * W.bar + 1.5),
    loopCue('site-write', pack, work(), targets['site-write'], 72, 6 * SECTION * W.bar),
    loopCue('site-guess', pack, rest(), targets['site-guess'], 73, 4 * SECTION * W.bar),
    loopCue('site-final', pack, final(), targets['site-final'], 74, 6 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
