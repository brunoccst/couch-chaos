/**
 * Couch Court: a march far too grand for the case, on a harpsichord sort of pluck, a low
 * reed standing in for a bassoon and a trumpet, with a judge who knocks twice. Each loop is
 * four sections, about a minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/couch-court';
/** Two heavy beats to the bar, counted in four. */
const W = song(144, 4);
const SECTION = 8;

type Chords = [bass: string, fifth: string, upper: string][];

const chords = (text: string): Chords =>
  text.split('|').map((chord) => {
    const [bass, fifth, ...upper] = chord.trim().split(' ');
    return [bass!, fifth!, upper.join(' ')];
  });

/** All rise, in B flat. */
const A = chords(
  'Bb2 F2 D4 F4 Bb4|Eb3 Bb2 Eb4 G4 Bb4|F3 C3 Eb4 A4 C5|Bb2 F2 D4 F4 Bb4|' +
    'G2 D3 D4 G4 Bb4|C3 G2 Eb4 G4 C5|F3 C3 C4 F4 A4|F3 C3 Eb4 F4 A4',
);
/** The evidence, in G minor. */
const B = chords(
  'G2 D3 D4 G4 Bb4|D3 A2 D4 F#4 A4|G2 D3 D4 G4 Bb4|C3 G2 Eb4 G4 C5|' +
    'Eb3 Bb2 Eb4 G4 Bb4|Bb2 F2 D4 F4 Bb4|C3 G2 E4 G4 Bb4|F3 C3 C4 F4 A4',
);
/** The closing speech, in E flat. */
const C = chords(
  'Eb3 Bb2 Eb4 G4 Bb4|Bb2 F2 D4 F4 Bb4|Eb3 Bb2 Eb4 G4 Bb4|Ab2 Eb3 Eb4 Ab4 C5|' +
    'F2 C3 F4 Ab4 C5|Bb2 F2 F4 Bb4 D5|Eb3 Bb2 G4 Bb4 Eb5|F3 C3 Eb4 A4 C5',
);

const TUNE_A = [
  'Bb4:1.5 Bb4:0.5 D5:1 F5:1',
  'G5:1.5 F5:0.5 Eb5:1 G5:1',
  'F5:1.5 Eb5:0.5 C5:1 A4:1',
  'Bb4:3 -:1',
  'D5:1.5 D5:0.5 G5:1 Bb5:1',
  'C6:1.5 Bb5:0.5 G5:1 Eb5:1',
  'F5:1 A5:1 C6:1 A5:1',
  'F5:2 F4:0.5 G4:0.5 A4:1',
];
const TUNE_B = [
  'G4:1 Bb4:1 D5:2',
  'F#5:1.5 E5:0.5 D5:2',
  'G5:1 D5:1 Bb4:1 D5:1',
  'Eb5:3 C5:1',
  'G5:1.5 F5:0.5 Eb5:1 G5:1',
  'F5:2 D5:2',
  'E5:1 G5:1 Bb5:1 G5:1',
  'F5:3 -:1',
];
const TUNE_C = [
  'Eb5:2 G5:2',
  'F5:3 D5:1',
  'Eb5:1 F5:1 G5:1 Bb5:1',
  'C6:3 Ab5:1',
  'Ab5:1.5 G5:0.5 F5:2',
  'D6:2 Bb5:2',
  'Eb6:2 Bb5:1 G5:1',
  'F5:2 A5:1 C6:1',
];

/** Bass on the two beats, the harpsichord answering between. */
const march = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, fifth, upper] = strain[i]!;
      return [
        W.at('tuba', bar, 0, { name: bass, beats: 0.9, volume: 0.5 * volume }),
        W.at('tuba', bar, 2, { name: fifth, beats: 0.9, volume: 0.42 * volume }),
        ...[1, 3].flatMap((beat) =>
          upper.split(' ').map((name, voice) =>
            W.at('uke', bar, beat + voice * 0.03, {
              name,
              beats: 0.4,
              volume: 0.24 * volume,
              pan: 0.35,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** The harpsichord running up and down in eighths. */
const runs = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, , upper] = strain[i]!;
      const notes = upper.split(' ');
      return [
        W.at('bass', bar, 0, { name: bass, beats: 3, volume: 0.55 }),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((step) =>
          W.at('uke', bar, step / 2, {
            name: notes[[0, 1, 2, 1][step % 4]!]!,
            beats: 0.45,
            volume: (step % 2 ? 0.7 : 1) * volume,
            pan: 0.3,
          }),
        ),
      ];
    },
    from,
  );

const drums = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar, i) => [
      W.at('snare', bar, 1, { volume: 0.5 * volume, pan: -0.2 }),
      W.at('snare', bar, 3, { volume: 0.5 * volume, pan: -0.2 }),
      W.at('snare', bar, 3.5, { volume: 0.3 * volume, pan: -0.2 }),
      W.at('kick', bar, 0, { volume }),
      ...(i % 8 === 7 ? [W.at('crash', bar, 2, { volume: 0.2 * volume })] : []),
    ],
    from,
  );

const write = (): Note[] => [
  ...march(A, 0, 1),
  ...W.tune('clarinet', TUNE_A, 0.24, { octave: -1, pan: -0.2 }),

  ...runs(B, SECTION, 0.2),
  ...W.tune('clarinet', TUNE_B, 0.24, { from: SECTION, octave: -1, pan: 0.1 }),

  ...march(C, 2 * SECTION, 0.85),
  ...drums(2 * SECTION, SECTION, 0.25),
  ...W.tune('trumpet', TUNE_C, 0.12, { from: 2 * SECTION, octave: -1, pan: 0.2 }),

  ...march(A, 3 * SECTION, 1),
  ...drums(3 * SECTION, SECTION, 0.3),
  ...W.tune('trumpet', TUNE_A, 0.14, { from: 3 * SECTION, pan: 0.1 }),
  ...W.tune('clarinet', TUNE_A, 0.14, { from: 3 * SECTION, octave: -2, pan: -0.3 }),
];

/** While the lawyers talk: quiet runs, so they can be heard. */
const guess = (): Note[] => [
  ...runs(B, 0, 0.18),
  ...runs(A, SECTION, 0.16),
  ...W.tune('clarinet', TUNE_A, 0.08, { from: SECTION, octave: -2 }),
  ...runs(C, 2 * SECTION, 0.17),
  ...W.tune('celesta', TUNE_C, 0.12, { from: 2 * SECTION, pan: -0.2 }),
  ...march(B, 3 * SECTION, 0.55),
  ...W.tune('clarinet', TUNE_B, 0.1, { from: 3 * SECTION, octave: -1 }),
];

/** Case closed, with the whole court marching out. */
const final = (): Note[] => [
  ...march(A, 0, 1),
  ...march(C, SECTION, 1),
  ...drums(0, 2 * SECTION, 0.4),
  ...W.tune('trumpet', [...TUNE_A, ...TUNE_C], 0.2, { pan: 0.15 }),
  ...W.tune('clarinet', [...TUNE_A, ...TUNE_C], 0.13, { octave: -2, pan: -0.3 }),
  ...W.tune('celesta', TUNE_C, 0.12, { from: SECTION, pan: 0.35 }),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 4;
const intro = (): Note[] => {
  const strain = [...A, ...C];
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, march(strain, 0, 0.8)),
    ...from(1, W.tune('clarinet', [...TUNE_A, ...TUNE_C], 0.2, { octave: -1 })),
    ...from(2, drums(0, 16, 0.25)),
    ...from(3, W.tune('trumpet', [...TUNE_A, ...TUNE_C], 0.14, { pan: 0.2 })),
  ];
};

/** The gavel, twice. */
const gavel = (at: number): Note[] => [
  note('block', at, 'G3', 0.15, 1),
  note('thud', at, 'C5', 0.12, 1),
  note('block', at + 0.28, 'G3', 0.15, 1),
  note('thud', at + 0.28, 'C5', 0.12, 1),
];

const pluck = (at: number, names: string, volume: number): Note[] =>
  names.split(' ').map((name, i) => note('uke', at + i * 0.05, name, 0.35, volume));

const EFFECTS: Record<string, Effect> = {
  'card-slap': {
    seconds: 1,
    notes: [note('thud', 0, 'C6', 0.15, 1), ...pluck(0.2, 'Bb4 D5 F5', 0.6)],
  },
  'card-deal': { seconds: 0.8, level: 0.55, notes: pluck(0, 'F5 D5 Bb4 D5 F5', 0.6) },
  'player-done': { seconds: 0.5, level: 0.45, notes: pluck(0, 'D5 F5', 0.8) },
  'ballot-drop': {
    seconds: 0.45,
    level: 0.45,
    notes: [note('block', 0, 'D4', 0.1, 1), note('uke', 0.08, 'Bb5', 0.2, 0.4)],
  },
  'drum-roll': {
    seconds: 1.6,
    notes: Array.from({ length: 30 }, (_, i) => note('snare', i * 0.04, 'C4', 0.03, 0.3 + i / 50)),
  },
  'win-sting': {
    seconds: 2.4,
    notes: [
      ...[
        [0.6, 'Bb4', 0.18],
        [0.8, 'Bb4', 0.18],
        [1, 'F5', 0.8],
      ].map(([at, name, length]) =>
        note('trumpet', at as number, name as string, length as number, 0.6),
      ),
      ...['Bb3', 'D4', 'F4'].map((name) => note('clarinet', 1, name, 0.8, 0.3)),
      note('crash', 1, 'C4', 0.6, 0.3),
    ],
  },
  /* Order in the court. */
  fanfare: { seconds: 1, level: 0.75, notes: gavel(0) },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('block', 0, 'G4', 0.1)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.2, 0.7)] },
};

const targets = {
  'court-intro': -18,
  'court-write': -20,
  'court-guess': -23,
  'court-final': -17,
};

export const court: GameScore = {
  pack,
  bpm: 72,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue('court-intro', pack, intro(), targets['court-intro'], 27, 16 * W.bar + 1),
    loopCue('court-write', pack, write(), targets['court-write'], 28, 4 * SECTION * W.bar),
    loopCue('court-guess', pack, guess(), targets['court-guess'], 29, 4 * SECTION * W.bar),
    loopCue('court-final', pack, final(), targets['court-final'], 30, 2 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
