/**
 * Hands Off the Cake: tiptoeing plucked strings in a pastry shop, which turn into a frantic chase
 * for the grab. In C major, with xylophone and a low reed for the bassoon.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/hands-off-the-cake';
/** Sneaking, and running. */
const S = song(100, 4);
const R = song(170, 4);
const SECTION = 8;

/** On tiptoe: short notes with air between them. */
const PLUCK_A = [
  'C4:0.5 -:0.5 E4:0.5 -:0.5 G4:0.5 -:0.5 E4:0.5 -:0.5',
  'A3:0.5 -:0.5 C4:0.5 -:0.5 E4:0.5 -:0.5 C4:0.5 -:0.5',
  'F3:0.5 -:0.5 A3:0.5 -:0.5 C4:0.5 -:0.5 A3:0.5 -:0.5',
  'G3:0.5 -:0.5 B3:0.5 -:0.5 D4:0.5 -:0.5 F4:0.5 -:0.5',
  'C4:0.5 -:0.5 E4:0.5 -:0.5 G4:0.5 -:0.5 C5:0.5 -:0.5',
  'D4:0.5 -:0.5 F4:0.5 -:0.5 A4:0.5 -:0.5 F4:0.5 -:0.5',
  'G3:0.5 -:0.5 B3:0.5 -:0.5 D4:0.5 -:0.5 G4:0.5 -:0.5',
  'C4:0.5 -:0.5 G3:0.5 -:0.5 C4:1 -:1',
];
const BASS_A = ['C2', 'A1', 'F1', 'G1', 'C2', 'D2', 'G1', 'C2'].map(
  (root) => `${root}:1 -:1 ${root}:1 -:1`,
);
const REED_A = [
  '-:4',
  '-:2 E3:0.5 F3:0.5 G3:1',
  '-:4',
  '-:2 F3:0.5 E3:0.5 D3:1',
  '-:4',
  '-:2 A3:0.5 G3:0.5 F3:1',
  '-:1 D3:0.5 E3:0.5 F3:1 F#3:1',
  'G3:1 -:1 C3:1 -:1',
];
/** Somebody is looking: a xylophone tune. */
const PLUCK_B = ['F', 'C', 'G', 'A', 'F', 'C', 'D', 'G'].map((chord) => {
  const notes = { F: 'A3 C4', C: 'G3 C4', G: 'G3 B3', A: 'A3 C4', D: 'A3 D4' }[chord]!.split(' ');
  return `-:1 ${notes[0]}:0.5 ${notes[1]}:0.5 -:1 ${notes[1]}:0.5 ${notes[0]}:0.5`;
});
const BASS_B = ['F2', 'C2', 'G1', 'A1', 'F2', 'C2', 'D2', 'G1'].map(
  (root) => `${root}:1 -:0.5 ${root}:0.5 ${root}:1 -:1`,
);
const WOOD_B = [
  'A5:0.5 C6:0.5 F6:1 E6:0.5 D6:0.5 C6:1',
  'G5:0.5 C6:0.5 E6:1 D6:0.5 E6:0.5 C6:1',
  'D6:0.5 B5:0.5 G5:1 A5:0.5 B5:0.5 D6:1',
  'C6:1 A5:0.5 E6:0.5 E6:1 -:1',
  'F6:0.5 E6:0.5 F6:0.5 A6:0.5 G6:1 F6:1',
  'E6:0.5 D6:0.5 E6:0.5 G6:0.5 C6:2',
  'F#6:0.5 E6:0.5 D6:1 A5:0.5 D6:0.5 F#6:1',
  'G6:1 F6:0.5 D6:0.5 B5:1 -:1',
];
/** Caught: everything holds its breath. */
const REED_C = [
  'C3:1.5 -:0.5 Eb3:2',
  'D3:1.5 -:0.5 F3:2',
  'Eb3:1.5 -:0.5 G3:2',
  'F3:1 F#3:1 G3:2',
  'Ab3:1.5 -:0.5 F3:2',
  'G3:1.5 -:0.5 Eb3:2',
  'D3:1 Eb3:1 E3:1 F3:1',
  'G3:2 -:2',
];

const clops = (at: typeof S.at, from: number, count: number, volume: number): Note[] =>
  S.bars(
    count,
    (bar) => [1, 3].map((beat) => at('clop', bar, beat, { name: 'C6', volume, pan: 0.4 })),
    from,
  );

const sneak = (): Note[] => [
  ...S.tune('uke', PLUCK_A, 0.5, { pan: -0.2 }),
  ...S.tune('bass', BASS_A, 0.7, { gap: 0.6 }),
  ...S.tune('clarinet', REED_A, 0.25, { pan: 0.3 }),
  ...clops(S.at, 0, SECTION, 0.18),

  ...S.tune('uke', PLUCK_B, 0.36, { pan: -0.2, from: SECTION }),
  ...S.tune('bass', BASS_B, 0.7, { gap: 0.6, from: SECTION }),
  ...S.tune('vibes', WOOD_B, 0.2, { pan: 0.25, from: SECTION }),
  ...S.bars(
    SECTION,
    (bar) => [0.66, 1.66, 2.66, 3.66].map((beat) => S.at('hat', bar, beat, { volume: 0.08 })),
    SECTION,
  ),

  ...S.tune('clarinet', REED_C, 0.3, { from: 2 * SECTION, pan: 0.2 }),
  ...S.bars(
    SECTION,
    (bar, i) => [
      S.at('block', bar, 0, { name: 'D6', volume: 0.2, pan: -0.3 }),
      S.at('block', bar, 2, { name: 'A5', volume: 0.16, pan: 0.3 }),
      ...(i % 2 ? [S.at('uke', bar, 3, { name: 'G5', beats: 0.3, volume: 0.3 })] : []),
    ],
    2 * SECTION,
  ),
  ...S.tune('bass', ['C2:4', 'Bb1:4', 'Ab1:4', 'G1:4', 'F1:4', 'Eb2:4', 'D2:4', 'G1:2 -:2'], 0.5, {
    from: 2 * SECTION,
    gap: 0.8,
  }),
];

/** The grab: the same tune, chased. */
const chase = (): Note[] => [
  ...R.tune('vibes', WOOD_B, 0.22, { pan: 0.2 }),
  ...R.tune('uke', PLUCK_A, 0.4, { pan: -0.3, octave: 1 }),
  ...R.bars(2 * SECTION, (bar) => [
    R.at('kick', bar, 0, { volume: 0.5 }),
    R.at('kick', bar, 2, { volume: 0.4 }),
    R.at('snare', bar, 1, { volume: 0.25 }),
    R.at('snare', bar, 3, { volume: 0.25 }),
    ...[0.5, 1.5, 2.5, 3.5].map((beat) => R.at('hat', bar, beat, { volume: 0.14 })),
  ]),
  ...R.tune('bass', [...BASS_A, ...BASS_B], 0.75, { gap: 0.6 }),
  ...R.tune('trumpet', WOOD_B, 0.16, { from: SECTION, octave: -1 }),
  ...R.tune('clarinet', REED_C, 0.2, { from: SECTION, octave: 1, pan: -0.2 }),
];

/** Crumbs everywhere: the whole shop sings. */
const final = (): Note[] => [
  ...S.tune('trumpet', WOOD_B, 0.2, { octave: -1, pan: 0.2 }),
  ...S.tune('vibes', WOOD_B, 0.18, { pan: -0.2 }),
  ...S.tune('uke', PLUCK_B, 0.45, { pan: -0.3 }),
  ...S.tune('tuba', BASS_B, 0.45, { gap: 0.7 }),
  ...clops(S.at, 0, SECTION, 0.25),
  ...S.bars(SECTION, (bar) => [
    S.at('kick', bar, 0, { volume: 0.45 }),
    S.at('snare', bar, 2, { volume: 0.2 }),
  ]),
  ...S.tune('clarinet', PLUCK_A, 0.2, { from: SECTION, octave: 1 }),
  ...S.tune('tuba', BASS_A, 0.45, { from: SECTION, gap: 0.7 }),
  ...S.tune('uke', PLUCK_A, 0.4, { from: SECTION, pan: -0.3 }),
  ...clops(S.at, SECTION, SECTION, 0.25),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 2.5;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((each) => each.at >= step * INTRO_STEP_BARS * S.bar - 0.001);
  // The tunes and their first bars again, to last as long as the pages do.
  const bars = 4 * INTRO_STEP_BARS;
  const again = <T>(lines: readonly T[]) => [...lines, ...lines.slice(0, bars - SECTION)];
  return [
    ...from(0, S.tune('uke', again(PLUCK_A), 0.5, { pan: -0.2 })),
    ...from(1, S.tune('bass', again(BASS_A), 0.7, { gap: 0.6 })),
    ...from(2, clops(S.at, 0, bars, 0.22)),
    ...from(3, S.tune('vibes', again(WOOD_B), 0.22, { pan: 0.25 })),
  ];
};

/** A wet splat. */
const splat = (at: number): Note[] => [
  note('rip', at, 'C3', 0.05, 0.4),
  note('thud', at, 'C4', 0.25),
  note('kick', at + 0.01, 'C2', 0.1),
  note('squeak', at + 0.1, 'C4', 0.08, 0.3, 'C6'),
];

/** The same names as the shared and guessing effects, so they play in their places. */
const EFFECTS: Record<string, Effect> = {
  /* A new table is laid. */
  'card-slap': {
    seconds: 0.9,
    notes: ['C5', 'E5', 'G5', 'C6'].map((name, i) => note('uke', i * 0.09, name, 0.3, 0.7)),
  },
  /* Now grab. */
  'card-deal': {
    seconds: 0.7,
    level: 0.6,
    notes: [note('whistle', 0, 'E6', 0.12), note('whistle', 0.18, 'B6', 0.3)],
  },
  'card-turn': { seconds: 0.45, notes: splat(0) },
  'player-done': { seconds: 0.35, level: 0.45, notes: [note('block', 0, 'G6', 0.05)] },
  'ballot-drop': {
    seconds: 0.45,
    level: 0.5,
    notes: [note('clop', 0, 'G5', 0.05), note('thud', 0.06, 'C5', 0.1, 0.5)],
  },
  'vote-land': { seconds: 0.5, notes: splat(0) },
  'point-tick': { seconds: 0.25, level: 0.4, notes: [note('celesta', 0, 'G6', 0.1)] },
  /* Everyone lunges at once, and something gets squashed. */
  'drum-roll': {
    seconds: 1.6,
    notes: [
      note('clarinet', 0, 'C3', 0.5, 0.7, 'G4'),
      ...splat(0.55),
      ...splat(0.7),
      note('celesta', 0.95, 'C6', 0.4, 0.5),
    ],
  },
  'win-sting': {
    seconds: 2,
    notes: ['C5', 'E5', 'G5', 'C6'].map((name, i) => note('vibes', i * 0.1, name, 0.4, 0.8)),
  },
  fanfare: {
    seconds: 1.8,
    notes: [
      ...['G4', 'C5', 'E5'].map((name, i) => note('trumpet', i * 0.14, name, 0.14, 0.7)),
      note('trumpet', 0.45, 'G5', 0.7, 0.8),
      note('crash', 0.45, 'C5', 0.3, 0.3),
    ],
  },
  countdown: { seconds: 0.2, level: 0.45, notes: [note('block', 0, 'C6', 0.03)] },
  'page-flip': {
    seconds: 0.35,
    level: 0.5,
    notes: [note('uke', 0, 'G5', 0.1), note('uke', 0.08, 'C6', 0.1)],
  },
};

const targets = { 'cake-intro': -18, 'cake-write': -20, 'cake-guess': -19, 'cake-final': -17 };

export const handsOffTheCake: GameScore = {
  pack,
  bpm: 100,
  barSeconds: S.bar,
  introStepSeconds: INTRO_STEP_BARS * S.bar,
  sectionSeconds: SECTION * S.bar,
  targets,
  cues: () => [
    onceCue(
      'cake-intro',
      pack,
      intro(),
      targets['cake-intro'],
      17,
      4 * INTRO_STEP_BARS * S.bar + 1,
    ),
    loopCue('cake-write', pack, sneak(), targets['cake-write'], 18, 3 * SECTION * S.bar),
    loopCue('cake-guess', pack, chase(), targets['cake-guess'], 19, 2 * SECTION * R.bar),
    loopCue('cake-final', pack, final(), targets['cake-final'], 20, 2 * SECTION * S.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
