/**
 * I Saw Everything: a street samba in two, with a deep drum, a shaker, bells and a whistle.
 * Each loop is six sections, about a minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Instrument, Note } from '../synth.ts';

const pack = 'games/i-saw-everything';
const W = song(104, 2);
const SECTION = 8;

type Chords = [bass: string, fifth: string, upper: string][];

const chords = (text: string): Chords =>
  text.split('|').map((chord) => {
    const [bass, fifth, ...upper] = chord.trim().split(' ');
    return [bass!, fifth!, upper.join(' ')];
  });

/** Down the high street, in G. */
const A = chords(
  'G2 D2 B4 D5 G5|G2 D2 B4 D5 G5|E2 B2 B4 E5 G5|A2 E2 C5 E5 A5|' +
    'D2 A2 C5 F#5 A5|D2 A2 C5 F#5 A5|G2 D2 B4 D5 G5|D2 A2 C5 D5 F#5',
);
/** Past the bakery, in C. */
const B = chords(
  'C3 G2 C5 E5 G5|C3 G2 C5 E5 G5|B2 F#2 B4 D5 F#5|E2 B2 B4 E5 G5|' +
    'A2 E2 C5 E5 A5|D2 A2 C5 F#5 A5|G2 D2 B4 D5 G5|G2 D2 B4 F5 G5',
);
/** Round the corner, in E minor. */
const C = chords(
  'E2 B2 B4 E5 G5|B2 F#2 B4 D#5 F#5|E2 B2 B4 E5 G5|A2 E2 C5 E5 A5|' +
    'C3 G2 C5 E5 G5|G2 D2 B4 D5 G5|A2 E2 C5 E5 A5|D2 A2 C5 F#5 A5',
);

const TUNE_A = [
  'D5:0.5 G5:0.25 B5:0.75 A5:0.5',
  'G5:0.75 D5:0.75 -:0.5',
  'E5:0.5 G5:0.25 B5:0.75 G5:0.5',
  'A5:1.5 -:0.5',
  'F#5:0.5 A5:0.25 C6:0.75 B5:0.5',
  'A5:0.75 F#5:0.75 -:0.5',
  'B5:0.25 B5:0.5 A5:0.25 G5:0.5 D5:0.5',
  'F#5:1 A5:0.5 -:0.5',
];
const TUNE_B = [
  'E5:0.75 G5:0.75 C6:0.5',
  'B5:0.25 C6:0.5 G5:1.25',
  'D5:0.75 F#5:0.75 B5:0.5',
  'G5:1.5 -:0.5',
  'C6:0.5 B5:0.25 A5:0.75 E5:0.5',
  'F#5:0.5 A5:0.25 D6:0.75 C6:0.5',
  'B5:1 G5:0.5 D5:0.5',
  'G5:0.5 -:0.5 D5:0.5 F5:0.5',
];
const TUNE_C = [
  'B4:1 E5:1',
  'D#5:0.75 F#5:0.75 B4:0.5',
  'E5:1 G5:1',
  'A5:0.75 G5:0.25 E5:1',
  'G5:1 C6:1',
  'B5:0.75 G5:0.75 D5:0.5',
  'C5:0.5 E5:0.5 A5:0.5 C6:0.5',
  'A5:0.25 F#5:0.5 D5:1.25',
];

/** The deep drum answers on the second beat, and the shaker never stops. */
const drums = (from: number, count: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar, i) => [
      W.at('kick', bar, 0, { volume: 0.45 * volume }),
      W.at('kick', bar, 1, { volume }),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((step) =>
        W.at('hat', bar, step / 4, {
          volume: (step % 4 === 3 ? 0.3 : 0.14) * volume,
          pan: 0.3,
        }),
      ),
      ...[0.5, 0.75, 1.5].map((beat) =>
        W.at('bongo', bar, beat, { name: 'A4', volume: 0.35 * volume, pan: -0.35 }),
      ),
      ...(i % 8 === 7 ? [W.at('snare', bar, 1.75, { volume: 0.5 * volume })] : []),
    ],
    from,
  );

/** Bass and the off-beat strum of a small guitar. */
const band = (strain: Chords, from: number, volume: number, strum: Instrument = 'uke'): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const [bass, fifth, upper] = strain[i]!;
      return [
        W.at('bass', bar, 0, { name: bass, beats: 0.6, volume: 0.65 * volume }),
        W.at('bass', bar, 1, { name: fifth, beats: 0.8, volume: 0.75 * volume }),
        ...[0.25, 0.75, 1.25, 1.75].flatMap((beat) =>
          upper.split(' ').map((name, voice) =>
            W.at(strum, bar, beat + voice * 0.01, {
              name,
              beats: 0.2,
              volume: 0.16 * volume,
              pan: -0.25,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** Street bells: two notes of the chord, high and low. */
const bells = (strain: Chords, from: number, volume: number): Note[] =>
  W.bars(
    strain.length,
    (bar, i) => {
      const notes = strain[i]![2].split(' ');
      return [0, 0.75, 1.25].map((beat, hit) =>
        W.at('celesta', bar, beat, {
          name: notes[hit === 1 ? 2 : 1]!,
          beats: 0.3,
          volume,
          pan: 0.4,
        }),
      );
    },
    from,
  );

/** Sections of eight bars: strain, the tune on top and how loud the drum is. */
const sections = (list: [Chords, string[], Instrument, number, number][]): Note[] =>
  list.flatMap(([strain, lines, lead, volume, drum], i) => [
    ...band(strain, i * SECTION, 0.9),
    ...drums(i * SECTION, SECTION, drum),
    ...W.tune(lead, lines, volume, { from: i * SECTION, gap: 0.85 }),
  ]);

/** While the parade passes: the whole street, a new voice each time round. */
const write = (): Note[] => [
  ...sections([
    [A, TUNE_A, 'clarinet', 0.24, 0.45],
    [B, TUNE_B, 'trumpet', 0.14, 0.45],
    [A, TUNE_A, 'whistle', 0.12, 0.5],
    [C, TUNE_C, 'accordion', 0.2, 0.3],
    [B, TUNE_B, 'clarinet', 0.24, 0.5],
    [A, TUNE_A, 'trumpet', 0.16, 0.55],
  ]),
  ...bells(A, 2 * SECTION, 0.14),
  ...bells(A, 5 * SECTION, 0.16),
];

/** While answering: the band a street away. */
const guess = (): Note[] =>
  [C, A, B, C, A, B].flatMap((strain, i) => [
    ...band(strain, i * SECTION, 0.6),
    ...(i % 2 ? bells(strain, i * SECTION, 0.14) : []),
    ...W.tune(i % 3 ? 'celesta' : 'clarinet', [TUNE_C, TUNE_A, TUNE_B][i % 3]!, 0.1, {
      from: i * SECTION,
    }),
    ...W.bars(SECTION, (bar) => [W.at('kick', bar, 1, { volume: 0.25 })], i * SECTION),
  ]);

const final = (): Note[] => [
  ...sections([
    [A, TUNE_A, 'trumpet', 0.18, 0.6],
    [B, TUNE_B, 'trumpet', 0.18, 0.6],
    [A, TUNE_A, 'whistle', 0.14, 0.6],
  ]),
  ...bells(A, 0, 0.15),
  ...bells(B, SECTION, 0.15),
  ...W.tune('accordion', [...TUNE_A, ...TUNE_B, ...TUNE_A], 0.1, { octave: -1 }),
];

/** One part joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 6;
const intro = (): Note[] => {
  const strain = [...A, ...B, ...A];
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, drums(0, 24, 0.4)),
    ...from(1, band(strain, 0, 0.9)),
    ...from(2, bells(strain, 0, 0.14)),
    ...from(3, W.tune('clarinet', [...TUNE_A, ...TUNE_B, ...TUNE_A], 0.22)),
  ];
};

const blast = (): Note[] => [
  note('whistle', 0, 'D7', 0.14, 1),
  note('whistle', 0.2, 'D7', 0.14, 1),
  note('whistle', 0.4, 'D7', 0.6, 1),
  note('kick', 0.4, 'C2', 0.3, 1),
];

const EFFECTS: Record<string, Effect> = {
  'card-slap': {
    seconds: 1,
    notes: [note('kick', 0, 'C2', 0.3, 1), note('celesta', 0.15, 'G6', 0.4, 0.6)],
  },
  'card-deal': {
    seconds: 0.8,
    level: 0.55,
    notes: ['G5', 'B5', 'D6'].map((name, i) => note('celesta', i * 0.09, name, 0.3, 0.7)),
  },
  'player-done': {
    seconds: 0.4,
    level: 0.45,
    notes: [note('whistle', 0, 'D6', 0.18, 0.7, 'A5')],
  },
  'ballot-drop': {
    seconds: 0.4,
    level: 0.45,
    notes: [note('bongo', 0, 'G4', 0.1, 1), note('bongo', 0.12, 'D5', 0.1, 0.8)],
  },
  'drum-roll': {
    seconds: 1.6,
    notes: Array.from({ length: 16 }, (_, i) =>
      note('bongo', i * 0.08, i % 2 ? 'D5' : 'G4', 0.06, 0.4 + i / 30),
    ),
  },
  'win-sting': {
    seconds: 1.8,
    notes: [
      ...['G5', 'B5', 'D6', 'G6'].map((name, i) => note('celesta', i * 0.08, name, 0.4, 0.7)),
      ...['G4', 'B4', 'D5'].map((name) => note('trumpet', 0.34, name, 0.6, 0.3)),
      note('kick', 0.34, 'C2', 0.3, 1),
      note('crash', 0.34, 'C4', 0.6, 0.3),
    ],
  },
  /* The whistle that starts the parade. */
  fanfare: { seconds: 1.3, notes: blast() },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('bongo', 0, 'C5', 0.1)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.2, 0.7)] },
};

const targets = {
  'parade-intro': -18,
  'parade-write': -19,
  'parade-guess': -23,
  'parade-final': -17,
};

export const parade: GameScore = {
  pack,
  bpm: 104,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  sectionSeconds: SECTION * W.bar,
  targets,
  cues: () => [
    onceCue('parade-intro', pack, intro(), targets['parade-intro'], 37, 24 * W.bar + 1),
    loopCue('parade-write', pack, write(), targets['parade-write'], 38, 6 * SECTION * W.bar),
    loopCue('parade-guess', pack, guess(), targets['parade-guess'], 39, 6 * SECTION * W.bar),
    loopCue('parade-final', pack, final(), targets['parade-final'], 40, 3 * SECTION * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
