/** Sound effects, built from the same instruments as the music. */
import { pitch } from './music.ts';
import { noise, type Note } from './synth.ts';

const hit = (
  instrument: Note['instrument'],
  at: number,
  name: string,
  length: number,
  volume = 1,
  extra: Partial<Note> = {},
): Note => ({ instrument, at, length, midi: pitch(name), volume, ...extra });

export interface Effect {
  seconds: number;
  room?: number;
  /** Loudest sample after mastering. */
  level?: number;
  notes: Note[];
}

/** One pop per seat, climbing a pentatonic scale. */
const POPS = ['F5', 'G5', 'A5', 'C6', 'D6', 'F6', 'G6', 'A6'];

function cheer(): Note[] {
  const random = noise(4242);
  const spread = (from: number, range: number) => from + ((random() + 1) / 2) * range;
  const claps = Array.from({ length: 260 }, (): Note => {
    const at = spread(0, 2.2) * spread(0.55, 0.45);
    return {
      instrument: 'snap',
      at,
      length: 0.05,
      volume: spread(0.1, 0.35) * Math.max(0.2, 1 - at / 2.6),
      pan: spread(-0.8, 1.6),
    };
  });
  // A crowd of sliding "woo" voices underneath the clapping.
  const voices = Array.from({ length: 14 }, (): Note => {
    const midi = Math.round(spread(60, 17));
    return {
      instrument: 'organ',
      at: spread(0, 0.5),
      length: spread(0.7, 1),
      from: midi - Math.round(spread(2, 5)),
      midi,
      volume: 0.09,
      pan: spread(-0.8, 1.6),
    };
  });
  return [...claps, ...voices];
}

function drumRoll(): Note[] {
  return Array.from({ length: 46 }, (_, i): Note => {
    const at = i * 0.036;
    return { instrument: 'snare', at, length: 0.03, volume: 0.25 + 0.6 * (i / 46) ** 2 };
  });
}

export const EFFECTS: Record<string, Effect> = {
  ...Object.fromEntries(
    POPS.map((name, seat) => [
      `pop-${seat + 1}`,
      { seconds: 0.3, level: 0.5, notes: [hit('tick', 0, name, 0.12, 1, { from: pitch(name) })] },
    ]),
  ),
  'page-flip': {
    seconds: 0.3,
    level: 0.45,
    notes: [hit('thud', 0, 'C8', 0.12), hit('thud', 0.09, 'C9', 0.1, 0.7)],
  },
  'card-slap': {
    seconds: 0.35,
    level: 0.7,
    notes: [hit('thud', 0, 'C7', 0.07), { instrument: 'kick', at: 0, length: 0.05, volume: 0.5 }],
  },
  'player-done': { seconds: 0.25, level: 0.3, notes: [hit('tick', 0, 'C6', 0.1)] },
  countdown: { seconds: 0.3, level: 0.5, notes: [hit('vibes', 0, 'A5', 0.05)], room: 0 },
  'ballot-drop': {
    seconds: 0.4,
    level: 0.5,
    notes: [hit('thud', 0, 'C6', 0.06), hit('tick', 0.06, 'C4', 0.1, 0.7)],
  },
  'card-deal': { seconds: 0.25, level: 0.45, notes: [hit('thud', 0, 'C9', 0.09)] },
  'card-turn': {
    seconds: 0.4,
    level: 0.5,
    notes: [hit('thud', 0, 'C8', 0.14), hit('tick', 0.14, 'F4', 0.1, 0.6)],
  },
  'vote-land': { seconds: 0.35, level: 0.5, notes: [hit('vibes', 0, 'C6', 0.05)] },
  'point-tick': { seconds: 0.12, level: 0.25, notes: [hit('tick', 0, 'C7', 0.03)] },
  'drum-roll': { seconds: 1.9, level: 0.6, notes: drumRoll() },
  /*
   * The slapstick moments. A character with no votes hears the first four in a row, so each
   * starts where its picture happens: the fall, the landing, the way back up and the birds.
   */
  whistle: {
    seconds: 0.55,
    level: 0.4,
    notes: [hit('organ', 0, 'C5', 0.45, 0.7, { from: pitch('C7') })],
  },
  slam: {
    seconds: 0.95,
    level: 0.75,
    notes: [
      hit('kick', 0.55, 'C2', 0.12, 1),
      hit('thud', 0.55, 'C6', 0.18, 0.9),
      hit('snare', 0.55, 'C4', 0.05, 0.4),
    ],
  },
  spring: {
    seconds: 1.75,
    level: 0.5,
    // A wobbling note that dies away.
    notes: Array.from({ length: 9 }, (_, i) =>
      hit('organ', 1.15 + i * 0.055, i % 2 ? 'F4' : 'C5', 0.05, 1 - i * 0.09, {
        from: pitch(i % 2 ? 'C5' : 'F4'),
      }),
    ),
  },
  birds: {
    seconds: 2.5,
    level: 0.3,
    notes: Array.from({ length: 10 }, (_, i) =>
      hit('vibes', 1.5 + i * 0.08, ['E7', 'G7', 'C7'][i % 3]!, 0.03, 0.8 - i * 0.05),
    ),
  },
  // The winner winds up for the leap.
  stretch: {
    seconds: 0.6,
    level: 0.45,
    notes: [hit('trombone', 0, 'C5', 0.4, 0.8, { from: pitch('C3') })],
  },
  // The answers slide in for the vote.
  skid: {
    seconds: 0.7,
    level: 0.4,
    notes: [
      ...Array.from({ length: 14 }, (_, i) => hit('hat', i * 0.028, 'C6', 0.03, 1 - i * 0.05)),
      hit('organ', 0, 'F5', 0.35, 0.25, { from: pitch('C6') }),
    ],
  },
  fanfare: {
    seconds: 2,
    level: 0.7,
    notes: [
      hit('trombone', 0, 'C4', 0.18, 0.6),
      hit('trombone', 0.19, 'C4', 0.1, 0.6),
      ...['A3', 'C4', 'F4'].map((name) => hit('trombone', 0.38, name, 0.8, 0.45)),
      hit('vibes', 0.38, 'F5', 0.6, 0.5),
      hit('kick', 0.38, 'C2', 0.1, 0.8),
    ],
  },
  'win-sting': {
    seconds: 2.4,
    level: 0.75,
    notes: [
      ...['F4', 'A4', 'C5', 'F5'].map((name, i) => hit('vibes', i * 0.1, name, 0.4, 0.7)),
      ...['A3', 'C4', 'E4', 'A4'].map((name) => hit('organ', 0.45, name, 1.1, 0.22)),
      hit('bass', 0.45, 'F2', 1.1, 0.8),
      hit('trombone', 0.45, 'F3', 1.1, 0.5, { from: pitch('C3') }),
    ],
  },
  'tie-sting': {
    seconds: 2.2,
    level: 0.7,
    notes: [
      // Two equal answers, two notes that cannot agree.
      hit('trombone', 0, 'F3', 0.25, 0.6),
      hit('trombone', 0.3, 'B3', 0.25, 0.6),
      hit('trombone', 0.6, 'F3', 0.25, 0.6),
      hit('trombone', 0.9, 'B3', 0.25, 0.6),
      ...['F3', 'B3'].map((name) => hit('organ', 1.2, name, 0.6, 0.3)),
    ],
  },
  cheer: { seconds: 3, level: 0.7, room: 0.3, notes: cheer() },
};
