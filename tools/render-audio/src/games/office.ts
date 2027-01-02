/**
 * Have You Seen This Monster?: lift music in the lost-property office. A soft bossa with a
 * vibraphone in front, brushes, and the ding of a lift. Six sections, about a minute and a half.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Instrument, Note } from '../synth.ts';

const pack = 'games/have-you-seen-this-monster';
const W = song(120, 4);
const SECTION = 8;

type Chords = [bass: string, fifth: string, upper: string][];

const chords = (text: string): Chords =>
  text.split('|').map((chord) => {
    const [bass, fifth, ...upper] = chord.trim().split(' ');
    return [bass!, fifth!, upper.join(' ')];
  });

/** At the counter, in F. */
const A = chords(
  'F2 C3 A4 C5 E5|F2 C3 A4 C5 E5|G2 D3 A#4 D5 F5|C2 G2 A#4 D5 E5|' +
    'A2 E3 C5 E5 G5|D2 A2 C5 F5 A5|G2 D3 A#4 D5 F5|C2 G2 A#4 C5 E5',
);
/** Down to the basement, in B flat. */
const B = chords(
  'A#2 F3 A4 D5 F5|A#2 F3 A4 D5 F5|A2 E3 G4 C5 E5|D2 A2 F#4 C5 D5|' +
    'G2 D3 A#4 D5 F5|G2 D3 A#4 D5 F5|C2 G2 A#4 D5 E5|C2 G2 A#4 C5 E5',
);
/** Among the shelves, in D minor. */
const C = chords(
  'D2 A2 F4 A4 C5|G2 D3 F4 A#4 D5|C2 G2 E4 G4 B4|F2 C3 E4 A4 C5|' +
    'A#2 F3 D4 F4 A4|E2 A#2 D4 G4 A#4|A2 E3 C#4 G4 A4|A2 E3 C#4 G4 A4',
);

const TUNE_A = [
  'A5:1.5 C6:0.5 E5:1 -:1',
  '-:0.5 G5:0.5 A5:0.5 C6:0.5 A5:2',
  'A#5:1.5 A5:0.5 F5:1 -:1',
  'E5:1 G5:1 A#5:1 -:1',
  'C6:1.5 B5:0.5 G5:1 E5:1',
  'F5:1 A5:1 D6:2',
  'C6:0.5 A#5:0.5 A5:0.5 F5:0.5 G5:2',
  'E5:1.5 -:0.5 C5:1 -:1',
];
const TUNE_B = [
  'D5:1 F5:1 A5:2',
  'A#5:0.5 A5:0.5 F5:1 D5:2',
  'C5:1 E5:1 G5:2',
  'F#5:1.5 A5:0.5 C6:2',
  'A#5:1 D6:1 F5:2',
  'G5:0.5 A5:0.5 A#5:1 D5:2',
  'E5:1 G5:1 A#5:1 D6:1',
  'C6:2 -:2',
];
const TUNE_C = [
  'F5:3 E5:1',
  'D5:3 -:1',
  'E5:3 D5:1',
  'C5:3 -:1',
  'D5:1 F5:1 A5:2',
  'G5:3 -:1',
  'C#5:1 E5:1 G5:2',
  'A5:3 -:1',
];

/** Brushes: a soft shaker all the way, and the bossa's knock of wood. */
const brushes = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar, i) => [
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((step) =>
        W.at('hat', bar, step / 2, {
          volume: (step % 2 ? 0.16 : 0.08) * volume,
          pan: 0.3,
        }),
      ),
      ...(i % 2 ? [1, 2.5] : [0, 1.5, 3]).map((beat) =>
        W.at('block', bar, beat, { name: 'E5', volume: 0.12 * volume, pan: -0.4, soft: true }),
      ),
      W.at('kick', bar, 0, { volume: 0.3 * volume }),
      W.at('kick', bar, 2, { volume: 0.2 * volume }),
    ],
    from,
  );

/** Bass on one and three with the pickup of a bossa, and soft chords between. */
const band = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, fifth, upper] = strain[i]!;
      return [
        W.at('bass', bar, 0, { name: bass, beats: 1.3, volume: 0.7 * volume }),
        W.at('bass', bar, 1.5, { name: fifth, beats: 0.4, volume: 0.5 * volume }),
        W.at('bass', bar, 2, { name: fifth, beats: 1.3, volume: 0.65 * volume }),
        W.at('bass', bar, 3.5, { name: bass, beats: 0.4, volume: 0.5 * volume }),
        ...[0, 1.5, 2.5].flatMap((beat) =>
          upper.split(' ').map((name, voice) =>
            W.at('piano', bar, beat + voice * 0.012, {
              name,
              beats: 0.5,
              volume: 0.09 * volume,
              pan: -0.2,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** Sections of eight bars: strain, tune, who plays it and how loud. */
const sections = (list: [Chords, string[], Instrument, number][]): Note[] =>
  list.flatMap(([strain, lines, lead, volume], i) => [
    ...band(strain, i * SECTION, 0.9),
    ...brushes(i * SECTION, SECTION, 1),
    ...W.tune(lead, lines, volume, { from: i * SECTION, gap: 0.9 }),
  ]);

const write = (): Note[] =>
  sections([
    [A, TUNE_A, 'vibes', 0.3],
    [B, TUNE_B, 'vibes', 0.3],
    [A, TUNE_A, 'clarinet', 0.2],
    [C, TUNE_C, 'vibes', 0.3],
    [B, TUNE_B, 'whistle', 0.09],
    [A, TUNE_A, 'celesta', 0.2],
  ]);

/** In front of the line-up: slower moving, and quieter. */
const guess = (): Note[] =>
  [C, C, A, C, C, A].flatMap((strain, i) => [
    ...band(strain, i * SECTION, 0.6),
    ...brushes(i * SECTION, SECTION, 0.5),
    ...W.tune(i % 2 ? 'vibes' : 'clarinet', strain === C ? TUNE_C : TUNE_A, 0.13, {
      from: i * SECTION,
    }),
  ]);

const final = (): Note[] => [
  ...sections([
    [A, TUNE_A, 'vibes', 0.34],
    [B, TUNE_B, 'trumpet', 0.14],
    [A, TUNE_A, 'vibes', 0.34],
  ]),
  ...W.tune('celesta', [...TUNE_A, ...TUNE_B, ...TUNE_A], 0.08, { octave: 0 }),
];

/** One part joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 3;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, band(A.concat(A).slice(0, 12), 0, 0.9)),
    ...from(1, brushes(0, 12, 0.9)),
    ...from(2, W.tune('vibes', [...TUNE_A, ...TUNE_A].slice(0, 12), 0.28)),
    ...from(3, W.tune('celesta', [...TUNE_A, ...TUNE_A].slice(0, 12), 0.1)),
  ];
};

/** The lift arrives: two bells, high then low. */
const ding = (): Note[] => [note('celesta', 0, 'E6', 0.9, 1), note('celesta', 0.35, 'C6', 1.1, 1)];

const EFFECTS: Record<string, Effect> = {
  /* A tag is stamped. */
  'card-slap': {
    seconds: 0.7,
    notes: [note('kick', 0, 'C2', 0.2, 1), note('block', 0.02, 'C5', 0.15, 0.8)],
  },
  'card-deal': {
    seconds: 0.8,
    level: 0.55,
    notes: ['C5', 'F5', 'A5'].map((name, i) => note('vibes', i * 0.09, name, 0.35, 0.7)),
  },
  'player-done': {
    seconds: 0.5,
    level: 0.45,
    notes: [note('celesta', 0, 'A5', 0.4, 1)],
  },
  'ballot-drop': {
    seconds: 0.4,
    level: 0.45,
    notes: [note('block', 0, 'G4', 0.1, 1), note('block', 0.12, 'D5', 0.1, 0.8)],
  },
  'drum-roll': {
    seconds: 1.6,
    notes: Array.from({ length: 16 }, (_, i) =>
      note('block', i * 0.08, i % 2 ? 'E5' : 'B4', 0.06, 0.35 + i / 30),
    ),
  },
  'win-sting': {
    seconds: 2,
    notes: [
      ...['F5', 'A5', 'C6', 'F6'].map((name, i) => note('vibes', i * 0.1, name, 0.8, 0.7)),
      ...['F4', 'A4', 'C5'].map((name) => note('trumpet', 0.42, name, 0.7, 0.25)),
      note('crash', 0.42, 'C4', 0.6, 0.2),
    ],
  },
  'sad-sting': {
    seconds: 1.8,
    notes: [
      note('trombone', 0, 'A3', 0.4, 0.8),
      note('trombone', 0.42, 'G#3', 0.4, 0.8),
      note('trombone', 0.84, 'G3', 0.8, 0.8, 'A3'),
    ],
  },
  fanfare: { seconds: 1.8, level: 0.55, notes: ding() },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('block', 0, 'C5', 0.1)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.2, 0.5)] },
};

const targets = {
  'office-intro': -19,
  'office-write': -20,
  'office-guess': -23,
  'office-final': -18,
};

export const office: GameScore = {
  pack,
  bpm: 120,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue('office-intro', pack, intro(), targets['office-intro'], 51, 12 * W.bar + 1.5),
    loopCue('office-write', pack, write(), targets['office-write'], 52, 6 * SECTION * W.bar),
    loopCue('office-guess', pack, guess(), targets['office-guess'], 53, 6 * SECTION * W.bar),
    loopCue('office-final', pack, final(), targets['office-final'], 54, 3 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
