/**
 * The score. All music is our own: a lounge band that is slightly out of its depth.
 * Every loop is 16 bars in F at the same tempo, so stages can change on a bar line.
 */
import { SAMPLE_RATE, type Note } from './synth.ts';

/** 104 beats per minute, rounded to a whole number of samples. */
export const BEAT = Math.round((SAMPLE_RATE * 60) / 104) / SAMPLE_RATE;
export const BAR = BEAT * 4;
export const BARS = 16;

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function pitch(name: string): number {
  const match = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!match) throw new Error(`Not a note: ${name}`);
  const [, letter, accidental, octave] = match;
  const shift = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return 12 * (Number(octave) + 1) + NAMES[letter!]! + shift;
}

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

const F = chord('F2', 'C3', 'A3 C4 E4');
const Dm = chord('D2', 'A2', 'F3 A3 C4');
const Gm = chord('G2', 'D3', 'F3 Bb3 D4');
const C = chord('C2', 'G2', 'E3 Bb3 D4');
const Bb = chord('Bb1', 'F2', 'A3 D4 F4');
const Bbm = chord('Bb1', 'F2', 'G3 Db4 F4');
const Am = chord('A1', 'E2', 'G3 C4 E4');
const D7 = chord('D2', 'A2', 'F#3 C4 E4');

export const PROGRESSION: Chord[] = [F, Dm, Gm, C, F, Dm, Gm, C, Bb, Bbm, Am, D7, Gm, C, F, C];

/** Melody as "note:beats", with "-" for a rest and "a>b" for a slide. */
function line(
  instrument: Note['instrument'],
  bar: number,
  text: string,
  extra: Partial<Note> = {},
): Note[] {
  let beat = bar * 4;
  const notes: Note[] = [];
  for (const token of text.trim().split(/\s+/)) {
    const [name, beats] = token.split(':') as [string, string];
    const length = Number(beats);
    if (name !== '-') {
      const [a, b] = name.split('>') as [string, string | undefined];
      notes.push({
        instrument,
        at: beat * BEAT,
        length: length * BEAT * 0.9,
        midi: pitch(b ?? a),
        ...(b ? { from: pitch(a) } : {}),
        ...extra,
      });
    }
    beat += length;
  }
  return notes;
}

const at = (
  instrument: Note['instrument'],
  bar: number,
  beat: number,
  extra: Partial<Note> = {},
) => ({
  instrument,
  at: (bar * 4 + beat) * BEAT,
  length: BEAT / 4,
  ...extra,
});

const bars = <T>(count: number, make: (bar: number, chord: Chord) => T[]): T[] =>
  Array.from({ length: count }, (_, bar) => make(bar, PROGRESSION[bar % BARS]!)).flat();

/** Two-to-a-bar plucked bass with a little walk into the next chord. */
const walkingBass = (count: number, volume = 0.8): Note[] =>
  bars(count, (bar, { bass, fifth }) => {
    const next = pitch(PROGRESSION[(bar + 1) % BARS]!.bass);
    const note = (beat: number, midi: number, beats: number): Note =>
      at('bass', bar, beat, { midi, length: beats * BEAT * 0.85, volume });
    return [
      note(0, pitch(bass), 1.5),
      note(2, pitch(fifth), 1),
      ...(bar % 2 === 1 ? [note(3.5, next - 1, 0.5)] : []),
    ];
  });

const snaps = (count: number, volume = 0.45): Note[] =>
  bars(count, (bar) => [
    at('snap', bar, 1, { volume, pan: 0.35 }),
    at('snap', bar, 3, { volume, pan: 0.35 }),
  ]);

/** Swung brushes: on the beat and late on the "and". */
const brushes = (count: number, volume = 0.2): Note[] =>
  bars(count, (bar) =>
    [0, 1, 2, 3].flatMap((beat) => [
      at('hat', bar, beat, { volume, pan: -0.3 }),
      at('hat', bar, beat + 0.66, { volume: volume * 0.55, pan: -0.3 }),
    ]),
  );

/** Organ chords on the off-beats. */
const comp = (count: number, volume = 0.16, offbeats = [1.66, 3]): Note[] =>
  bars(count, (bar, { notes }) =>
    offbeats.flatMap((beat) =>
      notes.map((name, i) =>
        at('organ', bar, beat, {
          midi: pitch(name),
          length: BEAT * 0.3,
          volume,
          pan: -0.4 + i * 0.1,
        }),
      ),
    ),
  );

const LOBBY_TUNE = [
  'A4:1.5 C5:0.5 -:1 A4:1',
  'F4:1.5 A4:0.5 D5:2',
  'Bb4:1 A4:0.66 G4:0.34 -:1 D4:1',
  'E4:0.66 G4:0.34 Bb4:1 A4:0.5 G4:0.5 -:1',
  'A4:1.5 C5:0.5 -:1 E5:1',
  'D5:1.5 C5:0.5 A4:2',
  'Bb4:0.66 C5:0.34 D5:1 -:1 Bb4:1',
  'C5:2 -:2',
  'F5:1.5 D5:0.5 -:1 Bb4:1',
  'F5:1.5 Db5:0.5 -:2',
  'E5:1 C5:0.66 A4:0.34 -:2',
  'F#4:0.66 A4:0.34 C5:1 D5:2',
  'D5:1 Bb4:1 G4:1 F4:1',
  'E4:1 G4:1 C5:1.5 -:0.5',
  'A4:3 -:1',
  '-:2 G4:0.66 G#4:0.34 G4:1',
];

/** The trombone answers in the gaps, not always with the right note. */
const TROMBONE_ASIDES: [bar: number, text: string][] = [
  [7, '-:2 E3:0.66 F3:0.34 G3:1'],
  [9, '-:2 F#3>F3:2'],
  [14, '-:2 C3:0.66 C#3:0.34 D3>C3:1'],
];

const tune = (instrument: Note['instrument'], volume: number, pan = 0.1): Note[] =>
  LOBBY_TUNE.flatMap((text, bar) => line(instrument, bar, text, { volume, pan }));

const asides = (volume: number): Note[] =>
  TROMBONE_ASIDES.flatMap(([bar, text]) => line('trombone', bar, text, { volume, pan: -0.15 }));

export const lobbyLoop = (): Note[] => [
  ...walkingBass(BARS, 0.7),
  ...snaps(BARS, 0.35),
  ...brushes(BARS, 0.13),
  ...comp(BARS, 0.11),
  ...tune('vibes', 0.5),
  ...asides(0.32),
];

/** Sneaky: short bass steps, a tiptoeing organ and long silences to think in. */
export const answerLoop = (): Note[] => [
  ...bars(BARS, (bar, { bass, fifth }) =>
    [
      [0, pitch(bass)],
      [1, pitch(bass) + 3],
      [2, pitch(fifth)],
      [2.66, pitch(fifth) + 1],
      [3, pitch(fifth)],
    ].map(([beat, midi]) =>
      at('bass', bar, beat!, { midi: midi!, length: BEAT * 0.3, volume: 0.75 }),
    ),
  ),
  ...snaps(BARS, 0.3),
  ...brushes(BARS, 0.09),
  ...[0, 4, 8, 12].flatMap((bar) => [
    ...line('organ', bar, '-:2 D5:0.33 -:0.33 C#5:0.34 D5:0.33 -:0.67', { volume: 0.2, pan: 0.3 }),
    ...line('organ', bar + 2, '-:1 A4:0.33 -:0.33 Bb4:0.34 -:0.33 A4:0.33 -:1.34', {
      volume: 0.2,
      pan: -0.3,
    }),
  ]),
  ...line('trombone', 7, '-:2 D3>Db3:2', { volume: 0.25 }),
  ...line('trombone', 15, '-:2 G2>C3:2', { volume: 0.25 }),
];

/** Layered over the answer loop for the last ten seconds. Same length, so it stays in step. */
export const answerSnare = (): Note[] =>
  bars(BARS, (bar) =>
    [0, 1, 1.66, 2, 3, 3.33, 3.66].map((beat) =>
      at('snare', bar, beat, { volume: beat % 1 === 0 ? 0.42 : 0.24 }),
    ),
  );

/** Half speed, bass and snaps only. */
export const voteLoop = (): Note[] => [
  ...bars(BARS, (bar, { bass, fifth }) => [
    at('bass', bar, 0, { midi: pitch(bass), length: BEAT * 1.8, volume: 0.85 }),
    at('bass', bar, 2, { midi: pitch(fifth), length: BEAT * 1.8, volume: 0.6 }),
  ]),
  ...bars(BARS, (bar) => [at('snap', bar, 2, { volume: 0.5, pan: 0.2 })]),
];

export const finalLoop = (): Note[] => [
  ...walkingBass(BARS, 0.8),
  ...snaps(BARS, 0.4),
  ...brushes(BARS, 0.2),
  ...comp(BARS, 0.12, [0.66, 1.66, 3]),
  ...tune('organ', 0.3, 0.15),
  ...tune('vibes', 0.3, -0.2),
  ...asides(0.4),
  ...bars(BARS, (bar, { notes }) => [
    at('kick', bar, 0, { volume: 0.75 }),
    at('kick', bar, 2, { volume: 0.6 }),
    at('snare', bar, 1, { volume: 0.3 }),
    at('snare', bar, 3, { volume: 0.34 }),
    ...(bar % 4 === 3
      ? notes.map((name) =>
          at('trombone', bar, 2.66, { midi: pitch(name), length: BEAT, volume: 0.2 }),
        )
      : []),
  ]),
];

/** The band warms up: one instrument joins at each of the four introduction steps. */
export const INTRO_BARS = 10;
export const INTRO_STEP = (INTRO_BARS * BAR) / 4;

export const introMusic = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP - 0.001);
  return [
    ...from(0, walkingBass(INTRO_BARS, 0.8)),
    ...from(1, snaps(INTRO_BARS, 0.4)),
    ...from(2, comp(INTRO_BARS, 0.15)),
    ...from(
      3,
      tune('vibes', 0.45).filter((note) => note.at < INTRO_BARS * BAR),
    ),
    ...line('trombone', 9, '-:2 C3:0.66 C#3:0.34 C3>F3:1', { volume: 0.4 }),
  ];
};

/* The two guessing games have short tunes of their own: eight bars, same tempo. */
export const SHORT_BARS = 8;

const shortBars = <T>(chords: Chord[], make: (bar: number, chord: Chord) => T[]): T[] =>
  chords.flatMap((each, bar) => make(bar, each));

const tuneLines = (instrument: Note['instrument'], tunes: string[], volume: number, pan = 0.1) =>
  tunes.flatMap((text, bar) => line(instrument, bar, text, { volume, pan }));

const Gmaj = chord('G2', 'D3', 'B3 D4 G4');
const Em = chord('E2', 'B2', 'G3 B3 D4');
const Cmaj = chord('C2', 'G2', 'E3 G3 C4');
const D = chord('D2', 'A2', 'F#3 A3 C4');
const A7 = chord('A1', 'E2', 'G3 C#4 E4');

/** Suspiciously True: a case to crack, in D minor. */
const CASE_CHORDS = [Dm, Dm, Gm, A7, Dm, Bb, Gm, A7];
/** That's Not a Horse: a bouncy afternoon at the easel, in G. */
const SKETCH_CHORDS = [Gmaj, Em, Cmaj, D, Gmaj, Cmaj, D, Gmaj];

/** Bass that creeps up to each chord and stops short. */
const creeping = (chords: Chord[], volume: number): Note[] =>
  shortBars(chords, (bar, { bass, fifth }) =>
    [
      [0, pitch(bass)],
      [1.66, pitch(bass) + 2],
      [2, pitch(bass) + 3],
      [3, pitch(fifth)],
    ].map(([beat, midi]) => at('bass', bar, beat!, { midi: midi!, length: BEAT * 0.35, volume })),
  );

/** Bass that hops between the root and the fifth. */
const hopping = (chords: Chord[], volume: number): Note[] =>
  shortBars(chords, (bar, { bass, fifth }) =>
    [bass, fifth, bass, fifth].map((name, beat) =>
      at('bass', bar, beat, { midi: pitch(name), length: BEAT * 0.5, volume }),
    ),
  );

const stabs = (chords: Chord[], volume: number, beats: number[]): Note[] =>
  shortBars(chords, (bar, { notes }) =>
    beats.flatMap((beat) =>
      notes.map((name, i) =>
        at('organ', bar, beat, {
          midi: pitch(name),
          length: BEAT * 0.25,
          volume,
          pan: -0.3 + i * 0.15,
        }),
      ),
    ),
  );

const CASE_TUNE = [
  'D5:0.66 E5:0.34 F5:1 -:2',
  '-:1 A4:0.66 C#5:0.34 D5:1.5 -:0.5',
  'Bb4:1 D5:1 G5:1.5 -:0.5',
  'E5:0.66 F5:0.34 E5:1 C#5:2',
  'D5:0.66 E5:0.34 F5:1 A5:1.5 -:0.5',
  'F5:1.5 D5:0.5 -:2',
  'Bb4:0.66 C5:0.34 D5:1 G4:1 -:1',
  'C#5:1 E5:1 A4:1 -:1',
];

const SKETCH_TUNE = [
  'B4:0.66 D5:0.34 G5:1 D5:1 B4:1',
  'E5:1.5 G5:0.5 -:1 E5:1',
  'C5:0.66 E5:0.34 G5:1 A5:1 G5:1',
  'F#5:1 A5:1 D5:1.5 -:0.5',
  'B4:0.66 D5:0.34 G5:1 B5:1.5 -:0.5',
  'G5:1 E5:1 C5:1 E5:1',
  'D5:0.66 E5:0.34 F#5:1 A5:1 C5:1',
  'G5:2 -:2',
];

export const caseWrite = (): Note[] => [
  ...creeping(CASE_CHORDS, 0.75),
  ...snaps(SHORT_BARS, 0.35),
  ...brushes(SHORT_BARS, 0.1),
  ...tuneLines('vibes', CASE_TUNE, 0.34),
];

export const caseGuess = (): Note[] => [
  ...creeping(CASE_CHORDS, 0.7),
  ...shortBars(CASE_CHORDS, (bar) => [at('snap', bar, 2, { volume: 0.45, pan: 0.2 })]),
  ...stabs(CASE_CHORDS, 0.12, [1.66]),
];

export const caseFinal = (): Note[] => [
  ...hopping(CASE_CHORDS, 0.8),
  ...snaps(SHORT_BARS, 0.4),
  ...brushes(SHORT_BARS, 0.2),
  ...stabs(CASE_CHORDS, 0.13, [0.66, 1.66, 3]),
  ...tuneLines('organ', CASE_TUNE, 0.28, 0.15),
  ...tuneLines('vibes', CASE_TUNE, 0.3, -0.2),
];

export const sketchWrite = (): Note[] => [
  ...hopping(SKETCH_CHORDS, 0.7),
  ...brushes(SHORT_BARS, 0.14),
  ...stabs(SKETCH_CHORDS, 0.11, [1, 3]),
  ...tuneLines('vibes', SKETCH_TUNE, 0.4),
];

export const sketchGuess = (): Note[] => [
  ...hopping(SKETCH_CHORDS, 0.6),
  ...snaps(SHORT_BARS, 0.35),
  ...stabs(SKETCH_CHORDS, 0.1, [1.66, 3.66]),
];

export const sketchFinal = (): Note[] => [
  ...walkingShort(SKETCH_CHORDS, 0.8),
  ...snaps(SHORT_BARS, 0.4),
  ...brushes(SHORT_BARS, 0.2),
  ...stabs(SKETCH_CHORDS, 0.13, [0.66, 1.66, 3]),
  ...tuneLines('organ', SKETCH_TUNE, 0.28, 0.15),
  ...tuneLines('vibes', SKETCH_TUNE, 0.3, -0.2),
];

const walkingShort = (chords: Chord[], volume: number): Note[] => [
  ...hopping(chords, volume),
  ...shortBars(chords, (bar) => [
    at('kick', bar, 0, { volume: 0.7 }),
    at('kick', bar, 2, { volume: 0.55 }),
    at('snare', bar, 1, { volume: 0.3 }),
    at('snare', bar, 3, { volume: 0.32 }),
  ]),
];

/** A short band call: bass, then the chords, then the tune. */
const call = (chords: Chord[], tunes: string[]): Note[] => {
  const after = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP - 0.001);
  return [
    ...after(0, hopping(chords, 0.7)),
    ...after(1, snaps(chords.length, 0.4)),
    ...after(2, stabs(chords, 0.12, [1.66, 3])),
    ...after(3, tuneLines('vibes', tunes, 0.45)),
  ];
};

export const caseIntro = (): Note[] =>
  call([...CASE_CHORDS, Dm, Dm], [...CASE_TUNE, 'D5:4', '-:4']);
export const sketchIntro = (): Note[] =>
  call([...SKETCH_CHORDS, Gmaj, Gmaj], [...SKETCH_TUNE, 'G5:4', '-:4']);
