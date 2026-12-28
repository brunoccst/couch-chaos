/** What every score is turned into, and the steps that turn notes into it. */
import { EFFECTS } from './effects.ts';
import { loudness, peak } from './loudness.ts';
import { mix, SAMPLE_RATE, type Instrument, type Note, type Stereo } from './synth.ts';

/** Extra music on both sides of the loop points, to hide the MP3 encoder's silence. */
export const LOOP_PAD = 1;

export interface Cue {
  /** Stable id, used by the presentation packs. */
  id: string;
  /** Who owns the file: the shared pages or one game. */
  pack: 'shared' | `games/${string}`;
  channels: Float32Array[];
  /** Loop points in seconds, for cues that repeat. */
  loop?: { start: number; end: number };
}

/** One game's music and effects. */
export interface GameScore {
  pack: `games/${string}`;
  bpm: number;
  barSeconds: number;
  /** How far into the introduction music each of its steps starts, per step. */
  introStepSeconds: number;
  /** A loop starts this much further in with each question or drawing, to vary the music. */
  sectionSeconds?: number;
  /** The loudness each piece of music is mastered to, by cue id. */
  targets: Record<string, number>;
  cues(): Cue[];
}

/**
 * In music, the scores' bass instruments all play the same deep, smooth bass. These are the
 * levels it takes over at. Sound effects keep their own instruments.
 */
const BASS_LEVELS: Partial<Record<Instrument, number>> = { bass: 0.265, tuba: 0.55 };

const deepen = (notes: Note[]): Note[] =>
  notes.map((note) => {
    const level = BASS_LEVELS[note.instrument];
    return level ? { ...note, instrument: 'deep', volume: (note.volume ?? 1) * level } : note;
  });

/** Scales to the target and rounds off anything that would clip. */
export function master(channels: Stereo, gain: number): Stereo {
  return channels.map((channel) =>
    channel.map((sample) => {
      const value = sample * gain;
      const size = Math.abs(value);
      if (size <= 0.7) return value;
      return Math.sign(value) * (0.7 + 0.18 * Math.tanh((size - 0.7) / 0.18));
    }),
  ) as Stereo;
}

/** Music that repeats, `seconds` long before it starts over. */
export function loopCue(
  id: string,
  pack: Cue['pack'],
  notes: Note[],
  target: number,
  seed: number,
  seconds: number,
): Cue {
  const length = Math.round(seconds * SAMPLE_RATE);
  const raw = mix(deepen(notes), length, { circular: true, seed });
  const mastered = master(raw, 10 ** ((target - loudness(raw)) / 20));
  const pad = LOOP_PAD * SAMPLE_RATE;
  const channels = mastered.map((channel) => {
    const padded = new Float32Array(length + 2 * pad);
    padded.set(channel.subarray(length - pad), 0);
    padded.set(channel, pad);
    padded.set(channel.subarray(0, pad), pad + length);
    return padded;
  });
  return { id, pack, channels, loop: { start: LOOP_PAD, end: LOOP_PAD + length / SAMPLE_RATE } };
}

/** Music that plays once, such as under the introduction. */
export function onceCue(
  id: string,
  pack: Cue['pack'],
  notes: Note[],
  target: number,
  seed: number,
  seconds: number,
): Cue {
  const raw = mix(deepen(notes), Math.round(seconds * SAMPLE_RATE), { seed });
  return { id, pack, channels: master(raw, 10 ** ((target - loudness(raw)) / 20)) };
}

/** Short mono sounds. `only` picks and orders them as they appear in `effects`. */
export function effectCues(
  pack: Cue['pack'],
  only: (id: string) => boolean,
  effects = EFFECTS,
  seed = 100,
): Cue[] {
  return Object.entries(effects).flatMap(([id, effect], i): Cue[] => {
    if (!only(id)) return [];
    const raw = mix(effect.notes, Math.round(effect.seconds * SAMPLE_RATE), {
      room: effect.room ?? 0.1,
      seed: seed + i,
    });
    const mono = raw[0].map((sample, n) => (sample + raw[1][n]!) / 2);
    const gain = (effect.level ?? 0.6) / peak([mono]);
    // A short fade so no file ends on a step.
    const fade = Math.round(0.02 * SAMPLE_RATE);
    const channel = mono.map(
      (sample, n) => sample * gain * Math.min(1, (mono.length - 1 - n) / fade),
    );
    return [{ id, pack, channels: [channel] }];
  });
}
