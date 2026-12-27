/**
 * Suspiciously True: slow, sneaky jazz in a detective's office, in D minor. Each loop is three
 * sections that sound different, over a minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/suspiciously-true';
const D = song(84, 4);
const SECTION = 8;

/** Creeping up: the main case. */
const BASS_A = [
  'D2:1 -:0.66 D2:0.34 F2:1 A2:1',
  'D2:1 -:0.66 D2:0.34 C2:1 A1:1',
  'Bb1:1 -:0.66 Bb1:0.34 D2:1 F2:1',
  'A1:1 -:0.66 A1:0.34 C#2:1 E2:1',
  'D2:1 -:0.66 D2:0.34 F2:1 G#2:1',
  'G2:1 -:0.66 G2:0.34 F2:1 D2:1',
  'E2:1 -:0.66 E2:0.34 Bb1:1 G#1:1',
  'A1:1 -:0.66 A1:0.34 G1:1 C#2:1',
];
const TUNE_A = [
  '-:1.66 A5:0.34 G#5:0.66 A5:0.34 F5:1',
  '-:1.66 E5:0.34 D5:2',
  '-:1.66 D5:0.34 C#5:0.66 D5:0.34 Bb5:1',
  '-:0.66 G5:0.34 E5:1 C#5:2',
  '-:1.66 A5:0.34 G#5:0.66 A5:0.34 D6:1',
  '-:1.66 Bb5:0.34 G5:2',
  '-:0.66 E5:0.34 G#5:0.66 Bb5:0.34 D6:2',
  'C#6:1 A5:1 -:2',
];
/** Following a lead: the bass walks and a clarinet thinks aloud. */
const BASS_B = [
  'G1:1 A1:1 Bb1:1 B1:1',
  'C2:1 D2:1 Eb2:1 E2:1',
  'F2:1 E2:1 D2:1 C2:1',
  'Bb1:1 D2:1 F2:1 E2:1',
  'Eb2:1 G2:1 Bb2:1 G2:1',
  'D2:1 F2:1 A2:1 F2:1',
  'E2:1 G2:1 Bb1:1 D2:1',
  'A1:1 C#2:1 E2:1 A1:1',
];
const TUNE_B = [
  'D4:1.66 Bb3:0.34 G4:2',
  'E4:0.66 F4:0.34 G4:1 C5:2',
  'A4:2 F4:1 C4:1',
  'D4:3 -:1',
  'G4:1.66 Eb4:0.34 Bb4:2',
  'A4:0.66 G4:0.34 F4:1 D4:2',
  'E4:1 G4:1 Bb4:1 D5:1',
  'C#5:2 A4:1 -:1',
];
/** A dead end: hardly anything but a ghost of a voice. */
const BASS_C = [
  'D2:3 -:1',
  'Bb1:3 -:1',
  'G1:3 -:1',
  'A1:2 E2:2',
  'D2:3 -:1',
  'F2:3 -:1',
  'G2:2 G#2:2',
  'A2:2 A1:2',
];
const TUNE_C = [
  'D4>A4:4',
  'A4>F4:3 -:1',
  'G4>Bb4:4',
  'Bb4>C#5:3 -:1',
  'F4>D5:4',
  'C5>A4:3 -:1',
  'Bb4:2 B4:2',
  'B4>C#5:3 -:1',
];

const CHORDS_B = [
  'G3 Bb3 D4',
  'G3 C4 E4',
  'A3 C4 F4',
  'F3 Bb3 D4',
  'G3 Bb3 Eb4',
  'F3 A3 D4',
  'G3 Bb3 D4',
  'G3 C#4 E4',
];

/** A clock on the wall. */
const clock = (from: number, count: number, volume: number): Note[] =>
  D.bars(
    count,
    (bar) =>
      [0, 1, 2, 3].map((beat) =>
        D.at('block', bar, beat, { name: beat % 2 ? 'A5' : 'D6', volume, pan: 0.5 }),
      ),
    from,
  );

const brushes = (from: number, count: number, volume: number): Note[] =>
  D.bars(
    count,
    (bar) =>
      [1, 1.66, 3, 3.66].map((beat) =>
        D.at('hat', bar, beat, { volume: beat % 1 ? volume * 0.5 : volume, pan: -0.4 }),
      ),
    from,
  );

const snaps = (from: number, count: number, beats: number[], volume: number): Note[] =>
  D.bars(count, (bar) => beats.map((beat) => D.at('snap', bar, beat, { volume, pan: -0.3 })), from);

const stabs = (from: number, chords: readonly string[], volume: number): Note[] =>
  D.bars(
    chords.length,
    (bar, i) =>
      [1.66, 3.66].flatMap((beat) =>
        chords[i]!.split(' ').map((name) =>
          D.at('organ', bar, beat, { name, beats: 0.25, volume, pan: -0.2 }),
        ),
      ),
    from,
  );

const bass = (lines: readonly string[], from: number, volume = 0.85): Note[] =>
  D.tune('bass', lines, volume, { from, gap: 0.7 });

const write = (): Note[] => [
  ...bass(BASS_A, 0),
  ...D.tune('celesta', TUNE_A, 0.26, { pan: 0.25 }),
  ...clock(0, SECTION, 0.18),
  ...brushes(0, SECTION, 0.11),

  ...bass(BASS_B, SECTION, 0.75),
  ...D.tune('clarinet', TUNE_B, 0.24, { from: SECTION, pan: 0.15 }),
  ...brushes(SECTION, SECTION, 0.16),
  ...snaps(SECTION, SECTION, [1, 3], 0.3),

  ...bass(BASS_C, 2 * SECTION, 0.7),
  ...D.tune('theremin', TUNE_C, 0.13, { from: 2 * SECTION, pan: -0.3, gap: 0.95 }),
  ...D.bars(
    SECTION,
    (bar, i) => [
      D.at('celesta', bar, 2.66, { name: i % 2 ? 'A6' : 'F6', beats: 0.3, volume: 0.16, pan: 0.4 }),
    ],
    2 * SECTION,
  ),
  ...clock(2 * SECTION, SECTION, 0.12),
];

/** While choosing: quieter, so that people can argue. */
const guess = (): Note[] => [
  ...bass(BASS_C, 0, 0.75),
  ...clock(0, SECTION, 0.2),
  ...D.tune('celesta', TUNE_A, 0.14, { pan: 0.2, octave: -1 }),

  ...bass(BASS_A, SECTION, 0.7),
  ...snaps(SECTION, SECTION, [2], 0.35),
  ...D.tune(
    'clarinet',
    TUNE_C.map((line) => line.replace(/[A-G][#b]?\d>/, '')),
    0.11,
    {
      from: SECTION,
      octave: -1,
    },
  ),

  ...bass(BASS_B, 2 * SECTION, 0.65),
  ...brushes(2 * SECTION, SECTION, 0.1),
  ...stabs(2 * SECTION, CHORDS_B, 0.06),
];

/** Case closed: the whole office band. */
const final = (): Note[] => [
  ...bass(BASS_A, 0),
  ...bass(BASS_B, SECTION),
  ...brushes(0, 2 * SECTION, 0.24),
  ...D.tune('trumpet', TUNE_A, 0.2, { pan: 0.2, octave: -1 }),
  ...D.tune('celesta', TUNE_A, 0.15, { pan: -0.3 }),
  ...D.tune('trumpet', TUNE_B, 0.22, { from: SECTION, pan: 0.2 }),
  ...D.tune('clarinet', TUNE_B, 0.14, { from: SECTION, pan: -0.3, octave: 1 }),
  ...stabs(SECTION, CHORDS_B, 0.08),
  ...D.bars(2 * SECTION, (bar) => [
    ...[0, 0.66, 1.66, 2, 2.66, 3.33, 3.66].map((beat, i) =>
      D.at('bongo', bar, beat, { name: i % 3 ? 'E4' : 'A3', volume: 0.22, pan: 0.4 }),
    ),
    D.at('kick', bar, 0, { volume: 0.4 }),
  ]),
  ...snaps(0, 2 * SECTION, [1, 3], 0.42),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 2;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((each) => each.at >= step * INTRO_STEP_BARS * D.bar - 0.001);
  return [
    ...from(0, bass(BASS_A, 0)),
    ...from(1, clock(0, SECTION, 0.2)),
    ...from(2, brushes(0, SECTION, 0.14)),
    ...from(3, D.tune('celesta', TUNE_A, 0.28, { pan: 0.2 })),
  ];
};

/** Typewriter keys. */
const KEYS = [0, 0.09, 0.16, 0.27, 0.34, 0.47, 0.54, 0.62, 0.73, 0.8, 0.92];
const typing = (): Note[] =>
  KEYS.flatMap((at, i) => [
    note('thud', at, i % 3 ? 'C8' : 'G7', 0.03, 0.8),
    note('tick', at, 'C7', 0.02, 0.12),
  ]);

/** The same names as the shared and guessing effects, so they play in their places. */
const EFFECTS: Record<string, Effect> = {
  /* A new fact is typed, and the bell rings. */
  'card-slap': {
    seconds: 1.7,
    room: 0.25,
    notes: [...typing(), note('celesta', 1.08, 'E7', 0.1, 0.8)],
  },
  /* Files are dealt onto the desk. */
  'card-deal': {
    seconds: 0.6,
    level: 0.55,
    notes: [
      note('thud', 0, 'C6', 0.1),
      note('thud', 0.14, 'G5', 0.1, 0.8),
      note('thud', 0.28, 'C6', 0.12),
    ],
  },
  'card-turn': {
    seconds: 0.45,
    level: 0.65,
    notes: [
      note('thud', 0, 'C5', 0.12),
      note('kick', 0, 'C2', 0.1),
      note('squeak', 0.16, 'A5', 0.05, 0.12, 'E5'),
    ],
  },
  'player-done': {
    seconds: 0.35,
    level: 0.45,
    notes: [note('tick', 0, 'C7', 0.03, 0.5), note('celesta', 0.03, 'E7', 0.1, 0.5)],
  },
  'ballot-drop': {
    seconds: 0.45,
    level: 0.5,
    notes: [note('thud', 0, 'G5', 0.12), note('tick', 0.05, 'C5', 0.05, 0.4)],
  },
  /* A camera flash for someone who was fooled. */
  'vote-land': {
    seconds: 0.6,
    level: 0.55,
    notes: [
      note('thud', 0, 'C9', 0.2, 0.8),
      note('snap', 0, 'C4', 0.1),
      note('celesta', 0.06, 'A6', 0.2, 0.4),
    ],
  },
  'point-tick': { seconds: 0.25, level: 0.4, notes: [note('block', 0, 'D6', 0.05)] },
  'drum-roll': {
    seconds: 2.6,
    room: 0.25,
    notes: [
      ...Array.from({ length: 6 }, (_, i) =>
        note('block', i * 0.4, i % 2 ? 'A5' : 'D6', 0.05, 0.5),
      ),
      note('theremin', 0, 'D4', 2, 0.5, 'A4'),
      ...['D2', 'Eb2', 'E2', 'F2', 'F#2'].map((name, i) =>
        note('bass', i * 0.4 + 0.2, name, 0.15, 0.8),
      ),
    ],
  },
  'win-sting': {
    seconds: 2.8,
    room: 0.25,
    notes: [
      note('gong', 0.08, 'D3', 1, 0.7),
      ...['D5', 'F5', 'A5', 'D6'].map((name, i) => note('celesta', 0.1 + i * 0.09, name, 0.3, 0.5)),
    ],
  },
  /* The file is slammed shut. */
  fanfare: {
    seconds: 1.9,
    notes: [
      ...['A2', 'G#2', 'G2'].map((name, i) => note('bass', i * 0.25, name, 0.2)),
      note('clarinet', 0.8, 'F3', 0.5, 0.6, 'C#3'),
      note('kick', 1.35, 'C2', 0.1),
      note('thud', 1.35, 'C5', 0.2),
    ],
  },
  countdown: { seconds: 0.2, level: 0.45, notes: [note('clop', 0, 'F6', 0.03)] },
  'page-flip': {
    seconds: 0.35,
    level: 0.5,
    notes: [note('thud', 0, 'C8', 0.1), note('thud', 0.11, 'G7', 0.09, 0.8)],
  },
};

const targets = { 'case-intro': -18, 'case-write': -20, 'case-guess': -22, 'case-final': -17 };

export const suspiciouslyTrue: GameScore = {
  pack,
  bpm: 84,
  barSeconds: D.bar,
  introStepSeconds: INTRO_STEP_BARS * D.bar,
  sectionSeconds: SECTION * D.bar,
  targets,
  cues: () => [
    onceCue('case-intro', pack, intro(), targets['case-intro'], 7, 4 * INTRO_STEP_BARS * D.bar + 1),
    loopCue('case-write', pack, write(), targets['case-write'], 8, 3 * SECTION * D.bar),
    loopCue('case-guess', pack, guess(), targets['case-guess'], 9, 3 * SECTION * D.bar),
    loopCue('case-final', pack, final(), targets['case-final'], 10, 2 * SECTION * D.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
