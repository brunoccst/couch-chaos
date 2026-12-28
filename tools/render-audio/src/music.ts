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

/** What the shared cue list gives as the length of a step of an introduction. */
export const INTRO_BARS = 10;
export const INTRO_STEP = (INTRO_BARS * BAR) / 4;
