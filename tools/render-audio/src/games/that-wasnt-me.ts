/**
 * That Wasn’t Me: a sneaky tango at a masked ball, in A minor, for violin, clarinet and piano.
 * Sixteen bars of 2/4 to a section, and the loops are about a minute.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/that-wasnt-me';
const T = song(116, 2);
const SECTION = 16;

interface Chord {
  bass: string;
  fifth: string;
  notes: string[];
}
const chord = (bass: string, fifth: string, notes: string): Chord => ({
  bass,
  fifth,
  notes: notes.split(' '),
});
const Am = chord('A2', 'E2', 'A3 C4 E4');
const Dm = chord('D2', 'A2', 'A3 D4 F4');
const E7 = chord('E2', 'B2', 'G#3 D4 E4');
const F = chord('F2', 'C3', 'A3 C4 F4');
const C = chord('C2', 'G2', 'G3 C4 E4');
const G = chord('G2', 'D2', 'B3 D4 G4');

const CHORDS_A = [Am, Am, Dm, Am, E7, E7, Am, Am, Am, Am, Dm, Dm, Am, E7, Am, E7];
const CHORDS_B = [C, C, G, G, Dm, Dm, Am, Am, F, F, C, C, Dm, E7, Am, E7];

/** The tango step: long, short, and a push into the next bar. */
const left = (chords: readonly Chord[], from: number, volume: number): Note[] =>
  T.bars(
    chords.length,
    (bar, i) => {
      const { bass, fifth, notes } = chords[i]!;
      return [
        T.at('piano', bar, 0, { name: bass, beats: 0.6, volume }),
        T.at('piano', bar, 1, { name: fifth, beats: 0.3, volume: volume * 0.8 }),
        T.at('bass', bar, 0, { name: bass, beats: 0.6, volume: volume * 0.9 }),
        ...[0.5, 1, 1.5].flatMap((beat) =>
          notes.map((name) =>
            T.at('piano', bar, beat, {
              name,
              beats: beat === 1.5 ? 0.15 : 0.3,
              volume: volume * 0.32,
              pan: -0.25,
            }),
          ),
        ),
      ];
    },
    from,
  );

const TUNE_A = [
  'E5:0.75 E5:0.25 E5:0.5 F5:0.5',
  'E5:1 -:0.5 C5:0.25 D5:0.25',
  'D5:0.75 D5:0.25 D5:0.5 E5:0.5',
  'C5:1.5 -:0.5',
  'B4:0.5 C5:0.5 D5:0.5 E5:0.5',
  'F5:0.75 E5:0.25 D5:0.5 B4:0.5',
  'C5:0.5 E5:0.5 A5:0.5 -:0.5',
  '-:1 G#4:0.5 A4:0.5',
  'E5:0.75 E5:0.25 G#5:0.5 A5:0.5',
  'E5:1.5 -:0.5',
  'F5:0.75 F5:0.25 A5:0.5 D6:0.5',
  'A5:1.5 -:0.5',
  'C6:0.5 B5:0.5 A5:0.5 E5:0.5',
  'G#5:0.75 F5:0.25 E5:0.5 D5:0.5',
  'C5:0.5 B4:0.5 A4:0.5 -:0.5',
  '-:1 E5>E4:0.5 -:0.5',
];
const TUNE_B = [
  'G4:0.5 C5:0.5 E5:0.75 D5:0.25',
  'C5:1 G4:1',
  'B4:0.5 D5:0.5 G5:0.75 F5:0.25',
  'D5:2',
  'A4:0.5 D5:0.5 F5:0.75 E5:0.25',
  'D5:1 F5:1',
  'E5:0.75 C5:0.25 A4:1',
  '-:2',
  'A4:0.5 C5:0.5 F5:0.75 G5:0.25',
  'A5:1.5 F5:0.5',
  'G5:0.75 E5:0.25 C5:1',
  'E5:2',
  'F5:0.5 E5:0.5 D5:0.5 C5:0.5',
  'B4:0.75 C5:0.25 D5:0.5 G#4:0.5',
  'A4:1 E5:1',
  'E4>E5:1.5 -:0.5',
];
/** Somebody behind a mask: the violin slides and hesitates. */
const TUNE_C = [
  'A4>E5:2',
  '-:2',
  'D5>A5:1.5 -:0.5',
  '-:2',
  'G#4>B4:2',
  'B4>D5:1.5 -:0.5',
  'C5:0.25 B4:0.25 C5:0.25 B4:0.25 A4:1',
  '-:2',
  'E5>A5:2',
  '-:2',
  'F5>D5:1.5 -:0.5',
  'D5>F5:1.5 -:0.5',
  'E5:0.25 D#5:0.25 E5:0.25 D#5:0.25 E5:1',
  'B4>G#4:2',
  'A4:0.5 -:1.5',
  'E4>G#4:1.5 -:0.5',
];

const snaps = (from: number, count: number, volume: number): Note[] =>
  T.bars(count, (bar) => [T.at('snap', bar, 1.5, { volume, pan: 0.35 })], from);

const write = (): Note[] => [
  ...left(CHORDS_A, 0, 0.5),
  ...T.tune('violin', TUNE_A, 0.24, { pan: 0.2 }),

  ...left(CHORDS_B, SECTION, 0.45),
  ...T.tune('clarinet', TUNE_B, 0.3, { from: SECTION, pan: -0.15 }),
  ...snaps(SECTION, SECTION, 0.28),

  ...left(CHORDS_A, 2 * SECTION, 0.35),
  ...T.tune('violin', TUNE_C, 0.2, { from: 2 * SECTION, pan: 0.25, gap: 0.95 }),

  ...left(CHORDS_B, 3 * SECTION, 0.5),
  ...T.tune('violin', TUNE_B, 0.22, { from: 3 * SECTION, pan: 0.2 }),
  ...T.tune('clarinet', TUNE_C, 0.12, { from: 3 * SECTION, pan: -0.3, gap: 0.95 }),
];

/** While matching: quieter, so that people can think. */
const guess = (): Note[] => [
  ...left(CHORDS_A, 0, 0.3),
  ...T.tune('clarinet', TUNE_C, 0.2, { octave: -1, gap: 0.95 }),
  ...snaps(0, SECTION, 0.2),

  ...left(CHORDS_B, SECTION, 0.28),
  ...T.tune('piano', TUNE_B, 0.22, { from: SECTION, pan: 0.2 }),

  ...left(CHORDS_A, 2 * SECTION, 0.3),
  ...T.tune('violin', TUNE_A, 0.11, { from: 2 * SECTION, octave: -1, pan: 0.2 }),

  ...left(CHORDS_B, 3 * SECTION, 0.25),
  ...T.tune('violin', TUNE_C, 0.1, { from: 3 * SECTION, gap: 0.95 }),
  ...snaps(3 * SECTION, SECTION, 0.2),
];

/** The masks come off. */
const final = (): Note[] => [
  ...left(CHORDS_A, 0, 0.6),
  ...T.tune('violin', TUNE_A, 0.26, { pan: 0.25 }),
  ...T.tune('clarinet', TUNE_A, 0.18, { pan: -0.25, octave: -1 }),
  ...left(CHORDS_B, SECTION, 0.6),
  ...T.tune('violin', TUNE_B, 0.26, { from: SECTION, pan: 0.25, octave: 1 }),
  ...T.tune('clarinet', TUNE_B, 0.22, { from: SECTION, pan: -0.25 }),
  ...T.bars(2 * SECTION, (bar) => [
    T.at('kick', bar, 0, { volume: 0.4 }),
    T.at('snare', bar, 1.5, { volume: 0.2 }),
    T.at('snare', bar, 1.75, { volume: 0.14 }),
  ]),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 6;
const intro = (): Note[] => {
  const twice = [...CHORDS_A, ...CHORDS_A.slice(0, 8)];
  const from = (step: number, notes: Note[]) =>
    notes.filter((each) => each.at >= step * INTRO_STEP_BARS * T.bar - 0.001);
  return [
    ...from(0, left(twice, 0, 0.5)),
    ...from(1, snaps(0, 24, 0.3)),
    ...from(2, T.tune('clarinet', [...TUNE_A, ...TUNE_A.slice(0, 8)], 0.22, { pan: -0.2 })),
    ...from(3, T.tune('violin', [...TUNE_A, ...TUNE_A.slice(0, 8)], 0.22, { pan: 0.2 })),
  ];
};

/** A fan snapping shut. */
const fan = (at: number): Note[] => [
  note('rip', at, 'C6', 0.09, 0.5),
  note('snap', at + 0.1, 'C5', 0.1),
  note('thud', at + 0.1, 'C7', 0.05, 0.6),
];

/** The same names as the shared and guessing effects, so they play in their places. */
const EFFECTS: Record<string, Effect> = {
  /* A new invitation arrives. */
  'card-slap': {
    seconds: 1.2,
    room: 0.25,
    notes: ['A5', 'C6', 'E6'].map((name, i) => note('celesta', i * 0.11, name, 0.25, 0.7)),
  },
  'card-deal': { seconds: 0.6, level: 0.55, notes: [...fan(0), ...fan(0.2)] },
  'card-turn': { seconds: 0.45, level: 0.65, notes: fan(0) },
  'player-done': {
    seconds: 0.35,
    level: 0.45,
    notes: [note('piano', 0, 'E6', 0.1, 0.7), note('tick', 0.02, 'C7', 0.02, 0.3)],
  },
  'ballot-drop': { seconds: 0.45, level: 0.5, notes: [note('snap', 0, 'C4', 0.1)] },
  'vote-land': {
    seconds: 0.8,
    level: 0.55,
    notes: [note('violin', 0, 'E5', 0.35, 0.8, 'A5'), note('thud', 0.35, 'C5', 0.1, 0.6)],
  },
  'point-tick': { seconds: 0.25, level: 0.4, notes: [note('celesta', 0, 'A6', 0.08)] },
  /* A trembling string before the masks come off. */
  'drum-roll': {
    seconds: 2.6,
    room: 0.25,
    notes: Array.from({ length: 22 }, (_, i) =>
      note('violin', i * 0.1, i % 2 ? 'F4' : 'E4', 0.08, 0.3 + i * 0.03),
    ),
  },
  'win-sting': {
    seconds: 2,
    room: 0.25,
    notes: [
      ...['A3', 'C4', 'E4', 'A4'].map((name) => note('piano', 0, name, 0.5, 0.6)),
      note('violin', 0.05, 'A5', 0.6, 0.6, 'E5'),
    ],
  },
  /* Two chords to end a dance. */
  fanfare: {
    seconds: 1.8,
    notes: [
      ...['G#3', 'D4', 'E4'].map((name) => note('piano', 0, name, 0.15, 0.8)),
      ...['A2', 'A3', 'C4', 'E4'].map((name) => note('piano', 0.3, name, 0.5, 0.9)),
      note('violin', 0.3, 'A5', 0.5, 0.6),
      ...fan(1),
    ],
  },
  countdown: { seconds: 0.2, level: 0.45, notes: [note('block', 0, 'A6', 0.03)] },
  'page-flip': { seconds: 0.35, level: 0.5, notes: fan(0) },
};

const targets = { 'masks-intro': -18, 'masks-write': -20, 'masks-guess': -22, 'masks-final': -17 };

export const thatWasntMe: GameScore = {
  pack,
  bpm: 116,
  barSeconds: T.bar,
  introStepSeconds: INTRO_STEP_BARS * T.bar,
  sectionSeconds: SECTION * T.bar,
  targets,
  cues: () => [
    onceCue(
      'masks-intro',
      pack,
      intro(),
      targets['masks-intro'],
      27,
      4 * INTRO_STEP_BARS * T.bar + 1,
    ),
    loopCue('masks-write', pack, write(), targets['masks-write'], 28, 4 * SECTION * T.bar),
    loopCue('masks-guess', pack, guess(), targets['masks-guess'], 29, 4 * SECTION * T.bar),
    loopCue('masks-final', pack, final(), targets['masks-final'], 30, 2 * SECTION * T.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
