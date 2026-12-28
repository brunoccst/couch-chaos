/**
 * Nobody Leaves the Attic: a slow lullaby in six, on a wheezy organ and a music box, with a
 * ghost that sings along and a long door that creaks. Each loop is four sections, about a
 * minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/nobody-leaves-the-attic';
/** Six eighths to a bar, two slow beats of three. */
const W = song(180, 6);
const SECTION = 8;

type Chords = [bass: string, upper: string][];

const chords = (text: string): Chords =>
  text.split('|').map((chord) => {
    const [bass, ...upper] = chord.trim().split(' ');
    return [bass!, upper.join(' ')];
  });

/** The lullaby, in D minor. */
const A = chords(
  'D3 F4 A4 D5|D3 F4 A4 D5|G2 G4 Bb4 D5|D3 F4 A4 D5|Bb2 F4 Bb4 D5|G2 G4 Bb4 D5|A2 E4 A4 C#5|A2 E4 G4 C#5',
);
/** Creeping up the stairs. */
const B = chords(
  'F2 F4 A4 C5|C3 E4 G4 C5|Bb2 F4 Bb4 D5|F2 F4 A4 C5|G2 G4 Bb4 D5|D3 F4 A4 D5|E3 G4 Bb4 D5|A2 E4 A4 C#5',
);
/** Something under the floorboards. */
const C = chords(
  'Eb3 G4 Bb4 Eb5|D3 F4 A4 D5|Eb3 G4 Bb4 Eb5|D3 F4 A4 D5|G2 G4 Bb4 D5|G#2 F4 B4 D5|A2 E4 A4 D5|A2 E4 G4 C#5',
);

const TUNE_A = [
  'D5:2 F5:1 A5:3',
  'G5:2 F5:1 E5:2 D5:1',
  'Bb5:2 A5:1 G5:3',
  'A5:3 F5:2 -:1',
  'D6:2 C6:1 Bb5:3',
  'Bb5:2 A5:1 G5:2 F5:1',
  'E5:2 F5:1 E5:2 C#5:1',
  'A4:4 -:2',
];
const TUNE_B = [
  'C5:2 F5:1 A5:3',
  'G5:2 E5:1 C5:3',
  'D5:2 F5:1 Bb5:3',
  'A5:3 C6:2 -:1',
  'Bb5:1 A5:1 G5:1 D5:3',
  'F5:1 E5:1 D5:1 A4:3',
  'G5:1 Bb5:1 D6:1 E6:3',
  'C#6:4 -:2',
];
const TUNE_C = [
  'G4>Bb4:6',
  'A4:4 -:2',
  'Bb4>Eb5:6',
  'D5:4 -:2',
  'D5:3 G5:3',
  'F5:3 D5:3',
  'E5:3 A5>D5:3',
  'C#5:4 -:2',
];

/** The organ breathes a chord on each of the two beats, the bass under the first. */
const sway = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, upper] = strain[i]!;
      return [
        W.at('bass', bar, 0, { name: bass, beats: 2.8, volume: 0.6 * volume }),
        ...[0, 3].flatMap((beat) =>
          upper.split(' ').map((name) =>
            W.at('organ', bar, beat + 0.1, {
              name,
              beats: 2.4,
              volume: 0.07 * volume,
              pan: -0.3,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** The music box turns the chord round and round. */
const box = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const notes = strain[i]![1].split(' ');
      return [0, 1, 2, 3, 4, 5].map((beat) =>
        W.at('celesta', bar, beat, {
          name: notes[[0, 1, 2, 1, 0, 2][beat]!]!,
          beats: 1,
          volume: (beat % 3 ? 0.7 : 1) * volume,
          pan: 0.35,
        }),
      );
    },
    from,
  );

/** A clock somewhere below. */
const clock = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar) => [
      W.at('block', bar, 0, { name: 'A5', volume, pan: -0.5 }),
      W.at('block', bar, 3, { name: 'E5', volume: 0.7 * volume, pan: 0.5 }),
    ],
    from,
  );

const write = (): Note[] => [
  ...sway(A, 0, 1),
  ...W.tune('celesta', TUNE_A, 0.26, { pan: 0.2 }),
  ...clock(0, SECTION, 0.1),

  ...sway(B, SECTION, 0.9),
  ...W.tune('organ', TUNE_B, 0.16, { from: SECTION, gap: 0.95 }),
  ...clock(SECTION, SECTION, 0.12),

  ...sway(C, 2 * SECTION, 0.7),
  ...W.tune('theremin', TUNE_C, 0.2, { from: 2 * SECTION, pan: 0.2, gap: 0.98 }),
  ...box(C, 2 * SECTION, 0.07),

  ...sway(A, 3 * SECTION, 1),
  ...box(A, 3 * SECTION, 0.1),
  ...W.tune('clarinet', TUNE_A, 0.2, { from: 3 * SECTION, pan: -0.2, octave: -1 }),
];

/** While choosing: little more than the box and the clock. */
const guess = (): Note[] => [
  ...box(A, 0, 0.14),
  ...clock(0, SECTION, 0.12),
  ...box(C, SECTION, 0.12),
  ...W.tune('theremin', TUNE_C, 0.08, { from: SECTION, gap: 0.98 }),
  ...sway(B, 2 * SECTION, 0.7),
  ...W.tune('celesta', TUNE_B, 0.18, { from: 2 * SECTION, pan: -0.2 }),
  ...box(A, 3 * SECTION, 0.1),
  ...clock(3 * SECTION, SECTION, 0.14),
  ...W.tune('clarinet', TUNE_A, 0.09, { from: 3 * SECTION, octave: -1 }),
];

/** Morning: the same lullaby, everyone awake. */
const final = (): Note[] => [
  ...sway(A, 0, 1),
  ...sway(B, SECTION, 1),
  ...box(A, 0, 0.1),
  ...box(B, SECTION, 0.1),
  ...W.tune('organ', [...TUNE_A, ...TUNE_B], 0.18, { pan: -0.2, gap: 0.95 }),
  ...W.tune('theremin', TUNE_A, 0.1, { pan: 0.25 }),
  ...W.tune('trumpet', TUNE_B, 0.12, { from: SECTION, pan: 0.2, octave: -1 }),
  ...W.bars(2 * SECTION, (bar) => [
    W.at('kick', bar, 0, { volume: 0.4 }),
    W.at('snap', bar, 3, { volume: 0.3, pan: 0.3 }),
    ...(bar % 4 === 0 ? [W.at('gong', bar, 0, { name: 'D3', beats: 6, volume: 0.2 })] : []),
  ]),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 3;
const intro = (): Note[] => {
  const strain = [...A, ...B.slice(0, 4)];
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, box(strain, 0, 0.14)),
    ...from(1, clock(0, 12, 0.12)),
    ...from(2, sway(strain, 0, 0.9)),
    ...from(3, W.tune('theremin', [...TUNE_A, ...TUNE_B.slice(0, 4)], 0.18, { gap: 0.95 })),
  ];
};

/** A door that takes its time. */
const creak = (): Note[] => [
  note('squeak', 0, 'C4', 0.5, 0.7, 'G3'),
  note('squeak', 0.55, 'E4', 0.35, 0.8, 'C4'),
  note('squeak', 0.95, 'A3', 0.7, 0.9, 'F4'),
  note('thud', 1.75, 'C3', 0.25, 1),
];

const EFFECTS: Record<string, Effect> = {
  'card-slap': {
    seconds: 1.2,
    notes: [note('thud', 0, 'C3', 0.2, 1), note('celesta', 0.15, 'D6', 0.6, 0.5)],
  },
  'card-deal': {
    seconds: 1,
    level: 0.55,
    notes: ['D5', 'F5', 'A5'].map((name, i) => note('celesta', i * 0.12, name, 0.4, 0.7)),
  },
  'player-done': {
    seconds: 0.6,
    level: 0.45,
    notes: [note('theremin', 0, 'A5', 0.25, 0.8, 'D5')],
  },
  'ballot-drop': {
    seconds: 0.5,
    level: 0.45,
    notes: [note('block', 0, 'D5', 0.1, 1), note('celesta', 0.08, 'A5', 0.25, 0.4)],
  },
  'drum-roll': {
    seconds: 2.2,
    notes: [
      ...[0, 0.5, 0.95, 1.3].map((at) => note('kick', at, 'C2', 0.2, 0.9)),
      note('theremin', 0, 'D5', 1.5, 0.5, 'A4'),
    ],
  },
  'win-sting': {
    seconds: 2,
    notes: [
      ...['D5', 'F#5', 'A5', 'D6'].map((name, i) => note('celesta', i * 0.11, name, 0.6, 0.7)),
      ...['D4', 'F#4', 'A4'].map((name) => note('organ', 0.44, name, 0.9, 0.25)),
    ],
  },
  /* The door creaks open: somebody is about to be caught. */
  fanfare: { seconds: 2.3, notes: creak() },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('block', 0, 'A5', 0.1)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.25, 0.6)] },
};

const targets = {
  'attic-intro': -19,
  'attic-write': -21,
  'attic-guess': -23,
  'attic-final': -18,
};

export const attic: GameScore = {
  pack,
  bpm: 60,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue('attic-intro', pack, intro(), targets['attic-intro'], 17, 12 * W.bar + 1),
    loopCue('attic-write', pack, write(), targets['attic-write'], 18, 4 * SECTION * W.bar),
    loopCue('attic-guess', pack, guess(), targets['attic-guess'], 19, 4 * SECTION * W.bar),
    loopCue('attic-final', pack, final(), targets['attic-final'], 20, 2 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
