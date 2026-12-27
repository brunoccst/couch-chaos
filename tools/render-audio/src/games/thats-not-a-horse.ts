/**
 * That's Not a Horse: a waltz in a painter's studio, with accordion, small guitar and coconut
 * hooves. Each loop is four sections that sound different, about a minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { pitch } from '../music.ts';
import { song } from '../song.ts';
import type { Instrument, Note } from '../synth.ts';

const pack = 'games/thats-not-a-horse';
const W = song(176, 3);
const SECTION = 16;

type Chords = [bass: string, upper: string][];

const chords = (text: string): Chords =>
  text.split('|').map((chord) => {
    const [bass, ...upper] = chord.trim().split(' ');
    return [bass!, upper.join(' ')];
  });

/** The main strain, in C. */
const A = chords(
  'C3 E4 G4 C5|G2 E4 G4 C5|A2 E4 A4 C5|E3 E4 A4 C5|D3 F4 A4 D5|A2 F4 A4 D5|G2 F4 G4 B4|D3 F4 G4 B4|' +
    'C3 E4 G4 C5|E3 D4 G#4 B4|F2 F4 A4 C5|F#2 F#4 A4 C5|G2 E4 G4 C5|G2 F4 G4 B4|C3 E4 G4 C5|G2 E4 G4 C5',
);
/** A sunnier second strain, in F. */
const B = chords(
  'F2 F4 A4 C5|C3 F4 A4 C5|F2 F4 A4 C5|C3 E4 G4 Bb4|C3 E4 G4 Bb4|G2 E4 G4 Bb4|F2 F4 A4 C5|C3 F4 A4 C5|' +
    'Bb2 F4 Bb4 D5|F2 F4 Bb4 D5|F2 F4 A4 C5|D3 F#4 A4 C5|G2 F4 Bb4 D5|C3 E4 G4 Bb4|F2 F4 A4 C5|G2 F4 G4 B4',
);
/** A thoughtful middle, in A minor. */
const C = chords(
  'A2 E4 A4 C5|E3 E4 A4 C5|E3 E4 G#4 B4|B2 E4 G#4 D5|E3 E4 G#4 D5|B2 E4 G#4 B4|A2 E4 A4 C5|E3 E4 A4 C5|' +
    'D3 F4 A4 D5|A2 F4 A4 D5|A2 E4 A4 C5|E3 E4 A4 C5|B2 F4 A4 D5|E3 E4 G#4 D5|A2 E4 A4 C5|G2 F4 G4 B4',
);

const TUNE_A = [
  'E5:2 G5:1',
  'E5:0.5 F5:0.5 E5:1 C5:1',
  'A5:2 E5:1',
  'C5:3',
  'D5:1 F5:1 A5:1',
  'G5:0.5 F5:0.5 D5:2',
  'B5:2 G5:1',
  'F5:1 D5:1 B4:1',
  'E5:2 G5:1',
  'B5:0.5 A5:0.5 G#5:1 E5:1',
  'A5:1 C6:1 A5:1',
  'F#5:1 A5:1 C6:1',
  'G5:1 E5:1 C5:1',
  'D5:1 F5:1 B4:1',
  'C5:2 E5:0.5 D5:0.5',
  'C5:1 -:2',
];
const TUNE_B = [
  'A4:1 C5:1 F5:1',
  'A5:2 F5:1',
  'C5:1 F5:1 A5:1',
  'G5:3',
  'E5:1 G5:1 Bb5:1',
  'Bb5:0.5 A5:0.5 G5:2',
  'F5:1 A5:1 C6:1',
  'A5:2 -:1',
  'D6:2 Bb5:1',
  'F5:1 Bb5:1 D6:1',
  'C6:2 A5:1',
  'F#5:1 A5:1 D6:1',
  'Bb5:1 G5:1 D5:1',
  'E5:1 G5:1 C6:1',
  'F5:2 A5:1',
  'G5:1 -:1 G4:1',
];
const TUNE_C = [
  'E5:3',
  'A4:1 C5:1 E5:1',
  'G#5:2 E5:1',
  'B4:3',
  'D5:2 E5:1',
  'G#5:1 B5:1 G#5:1',
  'A5:3',
  'E5:2 -:1',
  'F5:3',
  'D5:1 F5:1 A5:1',
  'C6:2 A5:1',
  'E5:3',
  'F5:1 D5:1 B4:1',
  'E5:1 G#4:1 B4:1',
  'A4:2 C5:1',
  'B4:1 D5:1 G5:1',
];

/** Oom on the first beat, two small chords after it. */
const waltz = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, upper] = strain[i]!;
      return [
        W.at('bass', bar, 0, { name: bass, beats: 0.9, volume: 0.75 * volume }),
        ...[1, 2].flatMap((beat) =>
          upper.split(' ').map((name, voice) =>
            W.at('uke', bar, beat + voice * 0.04, {
              name,
              beats: 0.5,
              volume: 0.3 * volume,
              pan: 0.35,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** The chords picked one note to a beat, for quieter moments. */
const picked = (strain: Chords, from: number, instrument: Instrument, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, upper] = strain[i]!;
      const notes = upper.split(' ');
      return [
        W.at('bass', bar, 0, { name: bass, beats: 1.8, volume: 0.6 }),
        ...[0, 1, 2].map((beat) =>
          W.at(instrument, bar, beat, {
            name: notes[(beat + i) % notes.length]!,
            beats: 0.8,
            volume,
            pan: beat === 1 ? -0.3 : 0.3,
          }),
        ),
      ];
    },
    from,
  );

/** A trot of two halves of a coconut. */
const hooves = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar) =>
      [0, 0.66, 1, 1.66, 2, 2.66].map((beat, i) =>
        W.at('clop', bar, beat, {
          name: i % 2 ? 'D5' : 'G5',
          volume: (i % 2 ? 0.7 : 1) * volume,
          pan: -0.45,
        }),
      ),
    from,
  );

const brushes = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar) => [1, 2].map((beat) => W.at('hat', bar, beat, { volume, pan: -0.25 })),
    from,
  );

/** While drawing and writing: accordion, then clarinet, then a quiet middle, then the trot. */
const write = (): Note[] => [
  ...waltz(A, 0, 1),
  ...W.tune('accordion', TUNE_A, 0.28, { pan: -0.15, gap: 0.92 }),
  ...hooves(12, 4, 0.18),

  ...waltz(B, SECTION, 0.9),
  ...brushes(SECTION, SECTION, 0.14),
  ...W.tune('clarinet', TUNE_B, 0.24, { from: SECTION, pan: 0.15 }),

  ...picked(C, 2 * SECTION, 'uke', 0.32),
  ...W.tune('celesta', TUNE_C, 0.26, { from: 2 * SECTION, pan: 0.2 }),
  ...W.tune('accordion', TUNE_C, 0.09, { from: 2 * SECTION, pan: -0.3, octave: -1, gap: 0.98 }),

  ...waltz(A, 3 * SECTION, 1),
  ...hooves(3 * SECTION, SECTION, 0.2),
  ...W.tune('accordion', TUNE_A, 0.2, { from: 3 * SECTION, pan: -0.2, gap: 0.92 }),
  ...W.tune('whistle', TUNE_A, 0.12, { from: 3 * SECTION, pan: 0.35 }),
];

/** While choosing: the same strains plucked and whispered, so people can talk. */
const guess = (): Note[] => [
  ...picked(C, 0, 'uke', 0.34),
  ...W.tune('celesta', TUNE_C, 0.2, { pan: 0.2 }),
  ...picked(A, SECTION, 'celesta', 0.2),
  ...W.tune('clarinet', TUNE_A, 0.12, { from: SECTION, pan: -0.2, octave: -1 }),
  ...picked(B, 2 * SECTION, 'uke', 0.32),
  ...W.tune('whistle', TUNE_B, 0.08, { from: 2 * SECTION, pan: 0.25 }),
  ...waltz(C, 3 * SECTION, 0.6),
  ...hooves(3 * SECTION + 8, 8, 0.12),
];

/** Winners: the whole band, kazoo and all. */
const final = (): Note[] => [
  ...waltz(A, 0, 1),
  ...waltz(B, SECTION, 1),
  ...hooves(0, 2 * SECTION, 0.24),
  ...W.tune('accordion', [...TUNE_A, ...TUNE_B], 0.22, { pan: -0.2, gap: 0.92 }),
  ...W.tune('kazoo', TUNE_A, 0.14, { pan: 0.2 }),
  ...W.tune('trumpet', TUNE_B, 0.16, { from: SECTION, pan: 0.2, octave: -1 }),
  ...W.tune('whistle', [...TUNE_A, ...TUNE_B], 0.07, { pan: 0.4, gap: 0.8 }),
  ...W.bars(2 * SECTION, (bar) => [
    W.at('kick', bar, 0, { volume: 0.5 }),
    W.at('snap', bar, 1, { volume: 0.42, pan: 0.3 }),
    W.at('snap', bar, 2, { volume: 0.36, pan: -0.3 }),
    ...(bar % 8 === 0 ? [W.at('crash', bar, 0, { volume: 0.18 })] : []),
  ]),
];

/** One instrument joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 6;
const intro = (): Note[] => {
  const strain = [...A, ...A.slice(0, 8)];
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, picked(strain, 0, 'uke', 0.34)),
    ...from(1, brushes(0, 24, 0.14)),
    ...from(2, hooves(0, 24, 0.16)),
    ...from(3, W.tune('accordion', [...TUNE_A, ...TUNE_A.slice(0, 8)], 0.24, { gap: 0.92 })),
  ];
};

const note = (
  instrument: Instrument,
  at: number,
  name: string,
  length: number,
  volume = 1,
  from?: string,
): Note => ({
  instrument,
  at,
  length,
  volume,
  midi: pitch(name),
  ...(from ? { from: pitch(from) } : {}),
});

/** Coconut hooves that break into a gallop. */
function gallop(): Note[] {
  const notes: Note[] = [];
  for (let at = 0, gap = 0.3; at < 2; at += gap, gap *= 0.9) {
    notes.push(note('clop', at, 'G5', 0.05, 0.9), note('clop', at + gap * 0.42, 'D5', 0.05, 0.7));
  }
  return notes;
}

const strum = (at: number, names: string, volume: number): Note[] =>
  names.split(' ').map((name, i) => note('uke', at + i * 0.03, name, 0.3, volume));

/** The same names as the shared and guessing effects, so they play in their places. */
const EFFECTS: Record<string, Effect> = {
  /* A sheet is torn off the pad. */
  'card-slap': {
    seconds: 1,
    notes: [
      note('rip', 0, 'C4', 0.55),
      note('thud', 0.6, 'C7', 0.1, 0.8),
      ...strum(0.62, 'C5 E5 G5', 0.6),
    ],
  },
  'card-deal': {
    seconds: 0.7,
    level: 0.55,
    notes: [
      note('rip', 0, 'C4', 0.14, 0.7),
      note('rip', 0.18, 'C4', 0.14, 0.7),
      ...strum(0.34, 'G4 C5 E5', 0.6),
    ],
  },
  'card-turn': { seconds: 0.35, level: 0.5, notes: [note('squeak', 0, 'A5', 0.1, 0.8, 'D5')] },
  'player-done': {
    seconds: 0.5,
    level: 0.45,
    notes: [note('squeak', 0, 'A5', 0.1, 0.8, 'D5'), note('squeak', 0.14, 'D6', 0.13, 0.8, 'F5')],
  },
  'ballot-drop': {
    seconds: 0.5,
    level: 0.45,
    notes: [note('bongo', 0, 'G4', 0.1, 1), note('celesta', 0.06, 'C6', 0.2, 0.3)],
  },
  'vote-land': {
    seconds: 0.4,
    notes: [note('clop', 0, 'G5', 0.05), note('clop', 0.09, 'D5', 0.05, 0.8)],
  },
  'point-tick': { seconds: 0.3, level: 0.4, notes: [note('celesta', 0, 'E6', 0.2)] },
  'drum-roll': { seconds: 2.4, notes: gallop() },
  'win-sting': {
    seconds: 1.9,
    notes: [
      ...['C6', 'E6', 'G6', 'C7'].map((name, i) => note('celesta', i * 0.09, name, 0.3, 0.7)),
      ...['C4', 'E4', 'G4', 'C5'].map((name) => note('accordion', 0.36, name, 0.8, 0.32)),
      note('snap', 0.36, 'C4', 0.1, 0.7),
      note('snap', 0.6, 'C4', 0.1, 0.6),
    ],
  },
  /* A horse laughs, on a kazoo. */
  fanfare: {
    seconds: 1.5,
    notes: [
      ...Array.from({ length: 9 }, (_, i) =>
        note('kazoo', i * 0.075, i % 2 ? 'E5' : 'A5', 0.08, 0.9 - i * 0.03),
      ),
      note('kazoo', 0.68, 'E4', 0.55, 0.9, 'C5'),
    ],
  },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('uke', 0, 'C6', 0.15)] },
  'page-flip': {
    seconds: 0.45,
    level: 0.45,
    notes: [note('rip', 0, 'C4', 0.2), ...strum(0.18, 'E5 G5', 0.5)],
  },
};

const targets = {
  'sketch-intro': -18,
  'sketch-write': -20,
  'sketch-guess': -22,
  'sketch-final': -17,
};

export const thatsNotAHorse: GameScore = {
  pack,
  bpm: 176,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue(
      'sketch-intro',
      pack,
      intro(),
      targets['sketch-intro'],
      7,
      4 * INTRO_STEP_BARS * W.bar + 1,
    ),
    loopCue('sketch-write', pack, write(), targets['sketch-write'], 8, 4 * SECTION * W.bar),
    loopCue('sketch-guess', pack, guess(), targets['sketch-guess'], 9, 4 * SECTION * W.bar),
    loopCue('sketch-final', pack, final(), targets['sketch-final'], 10, 2 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
