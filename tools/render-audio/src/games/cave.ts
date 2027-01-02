/**
 * The Dragon Is Only Napping: a lute and low drums in the dragon's cave. While the thieves grab,
 * the drums get busier every eight seconds and the lute faster, until someone's nerve gives way.
 */
import { effectCues, loopCue, onceCue, type GameScore } from '../cue.ts';
import type { Effect } from '../effects.ts';
import { note, song } from '../song.ts';
import type { Note } from '../synth.ts';

const pack = 'games/the-dragon-is-only-napping';
const W = song(96, 4);
const SECTION = 4;

/** One chord to a bar: the bass note, then the three the lute plucks, in D Dorian. */
const CHORDS: [string, string][] = [
  ['D2', 'D4 F4 A4'],
  ['D2', 'D4 F4 A4'],
  ['C2', 'C4 E4 G4'],
  ['D2', 'D4 F4 A4'],
  ['F2', 'C4 F4 A4'],
  ['C2', 'C4 E4 G4'],
  ['G2', 'D4 G4 B4'],
  ['D2', 'D4 F4 A4'],
];

const TUNE = [
  'D5:1.5 E5:0.5 F5:1 A5:1',
  'G5:1 F5:0.5 E5:0.5 D5:2',
  'E5:1.5 D5:0.5 C5:1 E5:1',
  'D5:3 -:1',
  'A5:1.5 G5:0.5 F5:1 C5:1',
  'E5:1 G5:1 E5:2',
  'B4:1 D5:1 G5:1.5 F5:0.5',
  'D5:3 -:1',
];

const at = (i: number) => CHORDS[i % CHORDS.length]!;

/** The lute: a chord rolled across, `steps` times to the bar. */
const lute = (from: number, count: number, steps: number, volume: number): Note[] =>
  W.bars(
    count,
    (bar) => {
      const [bass, upper] = at(bar);
      const names = upper.split(' ');
      return [
        W.at('bass', bar, 0, { name: bass, beats: 2, volume: 0.7 * volume }),
        W.at('bass', bar, 2, { name: bass, beats: 1.6, volume: 0.5 * volume }),
        ...Array.from({ length: steps }, (_, i) =>
          W.at('uke', bar, (i * 4) / steps, {
            name: names[[0, 1, 2, 1][i % 4]!]!,
            beats: 4 / steps,
            volume: (i % 2 ? 0.17 : 0.24) * volume,
            pan: -0.25,
          }),
        ),
      ];
    },
    from,
  );

/** Low drums: `beats` are where in the bar they are struck. */
const drums = (from: number, count: number, beats: number[], volume: number): Note[] =>
  W.bars(
    count,
    (bar) =>
      beats.flatMap((beat, i) => [
        W.at('thud', bar, beat, { volume: (i === 0 ? 0.55 : 0.33) * volume, pan: 0.2 }),
        ...(i === 0 ? [W.at('kick', bar, beat, { volume: 0.25 * volume })] : []),
      ]),
    from,
  );

const tune = (from: number, count: number, volume: number): Note[] =>
  W.tune('uke', [...TUNE, ...TUNE, ...TUNE].slice(0, count), volume, { from, gap: 0.95 });

const SLOW = [0, 2.5];
const QUICKER = [0, 1.5, 2, 3];
const FAST = [0, 0.75, 1.5, 2, 2.5, 3, 3.5];
const FASTEST = [0, 0.5, 1, 1.5, 2, 2.25, 2.5, 3, 3.25, 3.5, 3.75];

/** Twenty seconds, as long as a grab can last: four steps of two bars. */
const grab = (): Note[] =>
  [
    [SLOW, 4],
    [QUICKER, 8],
    [FAST, 8],
    [FASTEST, 16],
  ].flatMap(([beats, steps], i) => [
    ...lute(i * 2, 2, steps as number, 0.9),
    ...drums(i * 2, 2, beats as number[], 0.8 + i * 0.1),
    ...tune(i * 2, 2, 0.22),
  ]);

/** Everything else: the cave at rest. */
const rest = (): Note[] => [
  ...lute(0, 4 * SECTION, 4, 0.7),
  ...drums(0, 4 * SECTION, [0], 0.5),
  ...tune(SECTION, 2 * SECTION, 0.18),
  ...W.tune('celesta', TUNE.slice(0, SECTION), 0.07, { from: 3 * SECTION }),
];

const final = (): Note[] => [
  ...lute(0, 3 * SECTION * 2, 8, 0.9),
  ...drums(0, 3 * SECTION * 2, QUICKER, 0.9),
  ...tune(0, 3 * SECTION * 2, 0.3),
];

/** One part joins at each of the four steps of the introduction. */
const INTRO_STEP_BARS = 3;
const intro = (): Note[] => {
  const from = (step: number, notes: Note[]) =>
    notes.filter((note) => note.at >= step * INTRO_STEP_BARS * W.bar - 0.001);
  return [
    ...from(0, lute(0, 12, 4, 0.9)),
    ...from(1, drums(0, 12, SLOW, 0.8)),
    ...from(2, tune(0, 12, 0.26)),
    ...from(3, drums(0, 12, QUICKER, 0.5)),
  ];
};

const coins = (start: number, names: string[]): Note[] =>
  names.map((name, i) => note('celesta', start + i * 0.07, name, 0.25, 0.8));

const EFFECTS: Record<string, Effect> = {
  /* A new dragon settles down. */
  'card-slap': {
    seconds: 1.2,
    notes: [note('gong', 0, 'D2', 0.9, 0.5), note('thud', 0.05, 'C2', 0.3, 1)],
  },
  'card-deal': { seconds: 0.9, level: 0.55, notes: coins(0, ['A5', 'D6', 'F6', 'A6']) },
  'player-done': { seconds: 0.6, level: 0.5, notes: coins(0, ['E6', 'B6']) },
  'ballot-drop': { seconds: 0.6, level: 0.5, notes: coins(0, ['E6', 'B6']) },
  /* A fake snort. */
  'drum-roll': {
    seconds: 0.9,
    notes: [
      note('rip', 0, 'C3', 0.35, 1),
      note('trombone', 0, 'D2', 0.4, 0.9, 'G2'),
      note('thud', 0.05, 'C2', 0.2, 0.7),
    ],
  },
  /* The eye opens. */
  fanfare: {
    seconds: 1.4,
    level: 0.8,
    notes: [
      note('gong', 0, 'A2', 1, 0.8),
      note('crash', 0, 'C4', 0.5, 0.3),
      ...['D4', 'G#4', 'D5'].map((name) => note('trumpet', 0, name, 0.6, 0.35)),
    ],
  },
  'win-sting': {
    seconds: 1.8,
    notes: [
      ...coins(0, ['D6', 'F6', 'A6', 'D7']),
      ...['D5', 'F5', 'A5'].map((name) => note('uke', 0.35, name, 1, 0.6)),
    ],
  },
  'sad-sting': {
    seconds: 2,
    notes: [
      ...coins(0, ['A6', 'F6', 'D6', 'A5', 'F5', 'D5']),
      note('trombone', 0.45, 'F2', 0.9, 0.7, 'A2'),
      note('thud', 0.5, 'C2', 0.4, 0.8),
    ],
  },
  countdown: { seconds: 0.35, level: 0.5, notes: [note('thud', 0, 'C2', 0.12)] },
  'page-flip': { seconds: 0.45, level: 0.45, notes: [note('rip', 0, 'C4', 0.2, 0.5)] },
};

const targets = { 'cave-intro': -19, 'cave-write': -20, 'cave-guess': -23, 'cave-final': -18 };

export const cave: GameScore = {
  pack,
  bpm: 96,
  barSeconds: W.bar,
  introStepSeconds: INTRO_STEP_BARS * W.bar,
  targets,
  cues: () => [
    onceCue('cave-intro', pack, intro(), targets['cave-intro'], 61, 12 * W.bar + 1.5),
    loopCue('cave-write', pack, grab(), targets['cave-write'], 62, 8 * W.bar),
    loopCue('cave-guess', pack, rest(), targets['cave-guess'], 63, 4 * SECTION * W.bar),
    loopCue('cave-final', pack, final(), targets['cave-final'], 64, 24 * W.bar),
    ...effectCues(pack, () => true, EFFECTS),
  ],
};
