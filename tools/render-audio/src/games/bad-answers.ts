/**
 * Bad Answers Only: a swinging oom-pah variety band in B flat. The writing music is four sections,
 * each with another instrument in front, about a minute in all.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import { EFFECTS, type Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/bad-answers';
const B = song(126, 4);
const SECTION = 8;

/** The tuba's low note, its other note and the piano's chord, for each bar. */
type Bar = readonly [string, string, string];

const HOME: readonly Bar[] = [
  ['Bb1', 'F2', 'D4 F4 Bb4'],
  ['G1', 'D2', 'B3 F4 G4'],
  ['C2', 'G1', 'Bb3 E4 G4'],
  ['F1', 'C2', 'A3 Eb4 F4'],
  ['Bb1', 'F2', 'D4 F4 Bb4'],
  ['Eb2', 'E2', 'G3 Db4 Eb4'],
  ['F1', 'C2', 'A3 Eb4 F4'],
  ['Bb1', 'F1', 'D4 F4 Bb4'],
];
const LIFT: readonly Bar[] = [
  ['Eb2', 'Bb1', 'G3 Bb3 Eb4'],
  ['F2', 'C2', 'A3 C4 F4'],
  ['D2', 'A1', 'A3 D4 F4'],
  ['G1', 'D2', 'Bb3 D4 G4'],
  ['C2', 'G1', 'G3 C4 Eb4'],
  ['F1', 'C2', 'A3 Eb4 F4'],
  ['Bb1', 'F2', 'D4 F4 Bb4'],
  ['F1', 'C2', 'A3 C4 Eb4'],
];
const SULK: readonly Bar[] = [
  ['G1', 'D2', 'Bb3 D4 G4'],
  ['D2', 'A1', 'A3 C4 F#4'],
  ['G1', 'D2', 'Bb3 D4 G4'],
  ['C2', 'G1', 'G3 C4 Eb4'],
  ['Eb2', 'Bb1', 'G3 Bb3 Eb4'],
  ['Bb1', 'F2', 'F3 Bb3 D4'],
  ['C2', 'G1', 'Bb3 E4 G4'],
  ['F1', 'C2', 'A3 Eb4 F4'],
];

const TUNE_HOME = [
  'D5:0.66 Eb5:0.34 F5:0.66 D5:0.34 Bb4:1 F5:1',
  'G5:0.66 F5:0.34 D5:1 B4:1 -:1',
  'E5:0.66 F5:0.34 G5:0.66 E5:0.34 C5:1 Bb4:1',
  'A4:0.66 C5:0.34 Eb5:1 F5:1 -:1',
  'D5:0.66 Eb5:0.34 F5:0.66 Bb5:0.34 -:0.66 F5:0.34 D5:1',
  'Db5:0.66 Eb5:0.34 G5:1 E5:1 -:1',
  'F5:0.66 Eb5:0.34 C5:0.66 A4:0.34 F4:1 A4:1',
  'Bb4:1 F4:0.66 F#4:0.34 Bb4:1 -:1',
];
const TUNE_LIFT = [
  'G4:1.5 Bb4:0.5 Eb5:2',
  'F5:0.66 Eb5:0.34 C5:1 A4:2',
  'F4:1.5 A4:0.5 D5:2',
  'D5:0.66 C5:0.34 Bb4:1 G4:2',
  'C5:1 Eb5:1 G5:1 Eb5:1',
  'F5:0.66 Eb5:0.34 C5:0.66 Eb5:0.34 A4:2',
  'Bb4:1 D5:1 F5:2',
  'Eb5:1 C5:1 A4:1 F4:1',
];
/** The trombone has the blues. */
const TUNE_SULK = [
  'G3:1.5 Bb3:0.5 D4:2',
  'Db4>C4:2 A3:1 -:1',
  'Bb3:1.5 D4:0.5 G4:2',
  'F#4>Eb4:3 -:1',
  'G3:1 Bb3:1 Eb4:1 G4:1',
  'F4:2 D4:1 -:1',
  'E4:1 G4:1 Bb4:2',
  'A3>F4:3 -:1',
];
/** Short answers from the trombone, between the phrases. */
const ASIDES = [
  '-:4',
  '-:2 -:1 D3>B2:1',
  '-:4',
  '-:3 F3>C3:1',
  '-:4',
  '-:3 E3>Eb3:1',
  '-:4',
  '-:3 Bb2>F2:1',
];

const oompah = (chords: readonly Bar[], from: number, tuba = 0.55, piano = 0.3): Note[] =>
  B.bars(
    chords.length,
    (bar, i) => {
      const [low, other, chord] = chords[i]!;
      return [
        B.at('tuba', bar, 0, { name: low, beats: 0.55, volume: tuba }),
        B.at('tuba', bar, 2, { name: other, beats: 0.55, volume: tuba * 0.9 }),
        ...[1, 3].flatMap((beat) =>
          chord.split(' ').map((name, voice) =>
            B.at('piano', bar, beat, {
              name,
              beats: 0.35,
              volume: piano,
              pan: -0.4 + voice * 0.1,
            }),
          ),
        ),
      ];
    },
    from,
  );

/** Woodblocks on the back beat, and a little run at the end of each half. */
const blocks = (from: number, count: number, volume: number): Note[] =>
  B.bars(
    count,
    (bar, i) => [
      B.at('block', bar, 1, { name: 'C6', volume, pan: 0.4 }),
      B.at('block', bar, 3, { name: 'G5', volume, pan: 0.4 }),
      ...(i % 4 === 3
        ? [3, 3.33, 3.66].map((beat) =>
            B.at('block', bar, beat, { name: 'E6', volume: volume * 1.3, pan: -0.4 }),
          )
        : []),
    ],
    from,
  );

/** `crash` is off for the bar a loop starts on, where the cymbal would be cut in two. */
const drums = (from: number, count: number, volume = 1, crash = true): Note[] =>
  B.bars(
    count,
    (bar, i) => [
      ...[0, 2].map((beat) => B.at('kick', bar, beat, { volume: 0.5 * volume })),
      ...[1, 1.66, 3, 3.33, 3.66].map((beat) =>
        B.at('snare', bar, beat, { volume: (beat % 1 ? 0.13 : 0.28) * volume, pan: 0.1 }),
      ),
      ...[0, 1, 1.66, 2, 3, 3.66].map((beat) =>
        B.at('hat', bar, beat, { volume: 0.15 * volume, pan: -0.3 }),
      ),
      ...(crash && i % 8 === 0 ? [B.at('crash', bar, 0, { volume: 0.25 * volume, pan: 0.4 })] : []),
    ],
    from,
  );

const write = (): Note[] => [
  ...oompah(HOME, 0),
  ...B.tune('clarinet', TUNE_HOME, 0.2, { pan: 0.25, gap: 0.7 }),
  ...B.tune('trombone', ASIDES, 0.22, { pan: -0.2 }),
  ...blocks(0, SECTION, 0.12),

  ...oompah(LIFT, SECTION, 0.5, 0.26),
  ...B.tune('trumpet', TUNE_LIFT, 0.17, { from: SECTION, pan: 0.2 }),
  ...drums(SECTION, SECTION, 0.55),

  ...oompah(SULK, 2 * SECTION, 0.55, 0.22),
  ...B.tune('trombone', TUNE_SULK, 0.3, { from: 2 * SECTION, pan: -0.15, gap: 0.95 }),
  ...blocks(2 * SECTION, SECTION, 0.1),

  /* Everyone tiptoes: the piano has the tune and the tuba walks alone. */
  ...oompah(HOME, 3 * SECTION, 0.45, 0.1),
  ...B.tune('vibes', TUNE_HOME, 0.3, { from: 3 * SECTION, pan: -0.25, gap: 0.6 }),
  ...B.tune('clarinet', TUNE_LIFT, 0.08, { from: 3 * SECTION, pan: 0.35, gap: 0.95 }),
  ...blocks(3 * SECTION, SECTION, 0.14),
];

/** Over the last ten seconds, as long as the writing music so that it stays in step. */
const snare = (): Note[] =>
  B.bars(4 * SECTION, (bar) =>
    [0, 0.66, 1, 1.66, 2, 2.66, 3, 3.33, 3.66].map((beat) =>
      B.at('snare', bar, beat, { volume: beat % 1 === 0 ? 0.42 : 0.22 }),
    ),
  );

/** While voting: quieter, so that people can talk. */
const vote = (): Note[] => [
  ...oompah(SULK, 0, 0.55, 0.16),
  ...blocks(0, SECTION, 0.14),

  ...oompah(HOME, SECTION, 0.5, 0.16),
  ...B.tune('clarinet', TUNE_SULK, 0.13, { from: SECTION, octave: 1, gap: 0.9, pan: 0.2 }),

  ...oompah(LIFT, 2 * SECTION, 0.5, 0.14),
  ...B.tune('vibes', TUNE_LIFT, 0.2, { from: 2 * SECTION, pan: -0.2, gap: 0.6 }),
  ...blocks(2 * SECTION, SECTION, 0.1),
];

/** The curtain call: the whole band. */
const final = (): Note[] => [
  ...oompah(HOME, 0, 0.6, 0.26),
  ...B.tune('trumpet', TUNE_HOME, 0.26, { pan: 0.15, gap: 0.8 }),
  ...B.tune('clarinet', TUNE_HOME, 0.11, { pan: -0.35, gap: 0.8 }),
  ...B.tune('trombone', ASIDES, 0.3, { pan: -0.25 }),
  ...drums(0, SECTION, 1, false),

  ...oompah(LIFT, SECTION, 0.6, 0.26),
  ...B.tune('trumpet', TUNE_LIFT, 0.26, { from: SECTION, pan: 0.15 }),
  ...B.tune('trombone', TUNE_LIFT, 0.17, { from: SECTION, pan: -0.25, octave: -1 }),
  ...drums(SECTION, SECTION),
];

/** One part of the band joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 3;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((each) => each.at >= step * INTRO_STEP_BARS * B.bar - 0.001);
  // The tune and its first half again, to last as long as the pages do.
  const bars = 4 * INTRO_STEP_BARS;
  const chords = [...HOME, ...HOME.slice(0, bars - SECTION)];
  const lines = [...TUNE_HOME, ...TUNE_HOME.slice(0, bars - SECTION)];
  return [
    ...from(0, oompah(chords, 0, 0.6, 0)),
    ...from(1, oompah(chords, 0, 0, 0.3)),
    ...from(2, blocks(0, bars, 0.18)),
    ...from(3, B.tune('clarinet', lines, 0.24, { pan: 0.2, gap: 0.7 })),
  ];
};

/** The high parts were shrill in the music: rounder, and the woodblocks an octave down. */
const mellow = (notes: Note[]): Note[] =>
  notes.map((each) => {
    if (each.instrument === 'block') {
      return { ...each, midi: each.midi! - 12, volume: (each.volume ?? 1) * 0.7, soft: true };
    }
    const soft = ['clarinet', 'trumpet', 'vibes'].includes(each.instrument);
    return soft ? { ...each, soft } : each;
  });

/** The shared names, so that these play in their places. */
const OWN: Record<string, Effect> = {
  /* A new question: a drum roll of two taps, and the band hits it. */
  'card-slap': {
    seconds: 1.3,
    level: 0.7,
    notes: [
      note('snare', 0, 'C4', 0.05, 0.3),
      note('snare', 0.06, 'C4', 0.05, 0.4),
      note('crash', 0.12, 'C4', 0.05, 0.5),
      note('kick', 0.12, 'C2', 0.1),
      note('tuba', 0.12, 'Bb1', 0.25, 0.8),
    ],
  },
  /* Someone is done: two toots on a horn. */
  'player-done': {
    seconds: 0.5,
    level: 0.4,
    notes: [note('honk', 0, 'G4', 0.11, 1, 'Eb4'), note('honk', 0.17, 'E4', 0.16, 0.9, 'C4')],
  },
  countdown: { seconds: 0.2, level: 0.45, notes: [note('block', 0, 'C6', 0.05)] },
  'drum-roll': {
    seconds: 2.2,
    room: 0.2,
    notes: [
      ...Array.from({ length: 50 }, (_, i) =>
        note('snare', i * 0.036, 'C4', 0.03, 0.2 + 0.6 * (i / 50) ** 2),
      ),
      note('whistle', 0.4, 'C5', 1.3, 0.25, 'C7'),
    ],
  },
  'win-sting': {
    seconds: 2.4,
    level: 0.75,
    room: 0.2,
    notes: [
      ...[
        [0, 0.12, 'Bb4 D5 F4'],
        [0.18, 0.12, 'Bb4 D5 F4'],
        [0.36, 0.9, 'D5 F5 Bb4'],
      ].flatMap(([at, length, chord]) =>
        String(chord)
          .split(' ')
          .map((name) => note('trumpet', Number(at), name, Number(length), 0.5)),
      ),
      note('tuba', 0.36, 'Bb1', 0.8, 0.6),
      note('crash', 0.36, 'C4', 0.5, 0.6),
      note('kick', 0.36, 'C2', 0.1, 0.8),
    ],
  },
  /* Two answers share the win: the horns cannot agree who bows first. */
  'tie-sting': {
    seconds: 2.2,
    level: 0.7,
    notes: [
      note('honk', 0, 'F4', 0.2),
      note('honk', 0.3, 'B4', 0.2),
      note('honk', 0.6, 'F4', 0.2),
      note('honk', 0.9, 'B4', 0.2),
      note('crash', 1.2, 'C4', 0.4, 0.5),
      note('tuba', 1.2, 'Bb1', 0.6, 0.7),
    ],
  },
};

/** Shared effects, which this game's package does not repeat. */
const shared = (id: string) => id.startsWith('pop-') || id === 'page-flip' || id === 'cheer';

const targets = { intro: -18, answer: -20, 'answer-snare': -25, vote: -21, final: -17 };

export const badAnswers: GameScore = {
  pack,
  bpm: 126,
  barSeconds: B.bar,
  introStepSeconds: INTRO_STEP_BARS * B.bar,
  sectionSeconds: SECTION * B.bar,
  targets,
  cues: () => [
    onceCue('intro', pack, mellow(intro()), targets.intro, 6, 4 * INTRO_STEP_BARS * B.bar + 1),
    loopCue('answer', pack, mellow(write()), targets.answer, 2, 4 * SECTION * B.bar),
    loopCue('answer-snare', pack, snare(), targets['answer-snare'], 3, 4 * SECTION * B.bar),
    loopCue('vote', pack, mellow(vote()), targets.vote, 4, 3 * SECTION * B.bar),
    loopCue('final', pack, mellow(final()), targets.final, 5, 2 * SECTION * B.bar),
    ...effectCues(pack, (id) => !shared(id), { ...EFFECTS, ...OWN }),
  ],
};
