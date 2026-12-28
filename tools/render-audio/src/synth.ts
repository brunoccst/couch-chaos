/**
 * A small software synthesiser. Everything is computed from scratch with seeded noise,
 * so the same score always renders to the same samples.
 */
export const SAMPLE_RATE = 44_100;

export type Instrument =
  | 'organ'
  | 'vibes'
  | 'bass'
  | 'deep'
  | 'trombone'
  | 'snap'
  | 'kick'
  | 'snare'
  | 'hat'
  | 'tick'
  | 'thud'
  | 'tuba'
  | 'piano'
  | 'clarinet'
  | 'trumpet'
  | 'celesta'
  | 'theremin'
  | 'accordion'
  | 'uke'
  | 'clop'
  | 'block'
  | 'crash'
  | 'kazoo'
  | 'bongo'
  | 'squeak'
  | 'rip'
  | 'honk'
  | 'whistle'
  | 'gong'
  | 'violin';

export interface Note {
  instrument: Instrument;
  /** Start and length in seconds. */
  at: number;
  length: number;
  /** MIDI note number. Ignored by unpitched instruments. */
  midi?: number;
  /** MIDI note number to slide from. Trombone and organ only. */
  from?: number;
  volume?: number;
  /** A rounder start and less treble. Clarinet, trumpet, vibes and woodblock only. */
  soft?: boolean;
  /** -1 is left, 1 is right. */
  pan?: number;
}

/** Deterministic noise in [-1, 1). */
export function noise(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 0x80000000 - 1;
  };
}

export const frequency = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** State-variable filter. */
export function filter(cutoff: number, q: number) {
  let low = 0;
  let band = 0;
  return (input: number, at = cutoff) => {
    const g = Math.tan((Math.PI * Math.min(at, SAMPLE_RATE * 0.45)) / SAMPLE_RATE);
    const k = 1 / q;
    const a = 1 / (1 + g * (g + k));
    const v1 = a * (band + g * (input - low));
    const v2 = low + g * v1;
    band = 2 * v1 - band;
    low = 2 * v2 - low;
    return { low: v2, band: v1, high: input - k * v1 - v2 };
  };
}

/** Attack and release envelope around a held note. */
function hold(t: number, length: number, attack: number, release: number): number {
  if (t < attack) return t / attack;
  if (t <= length) return 1;
  return Math.max(0, 1 - (t - length) / release);
}

/** A sawtooth with the worst aliasing smoothed away (polyBLEP). */
function saw() {
  let phase = 0;
  return (hz: number) => {
    const step = hz / SAMPLE_RATE;
    phase = (phase + step) % 1;
    let value = 2 * phase - 1;
    if (phase < step) {
      const x = phase / step;
      value -= x + x - x * x - 1;
    } else if (phase > 1 - step) {
      const x = (phase - 1) / step;
      value -= x * x + x + x + 1;
    }
    return value;
  };
}

const TAU = Math.PI * 2;

/** One note as mono samples. */
export function voice(note: Note, seed: number): Float32Array {
  const { instrument, length } = note;
  const midi = note.midi ?? 60;
  const random = noise(seed);
  const tail: Record<Instrument, number> = {
    organ: 0.12,
    vibes: 0.9,
    deep: 0.18,
    bass: 0.12,
    trombone: 0.14,
    snap: 0.2,
    kick: 0.25,
    snare: 0.22,
    hat: 0.08,
    tick: 0.08,
    thud: 0.3,
    tuba: 0.1,
    piano: 0.5,
    clarinet: 0.1,
    trumpet: 0.12,
    celesta: 1.4,
    theremin: 0.4,
    accordion: 0.12,
    uke: 0.5,
    clop: 0.12,
    block: 0.12,
    crash: 1.6,
    kazoo: 0.08,
    bongo: 0.25,
    squeak: 0.03,
    rip: 0.03,
    honk: 0.06,
    whistle: 0.08,
    gong: 3,
    violin: 0.16,
  };
  const out = new Float32Array(Math.ceil((length + tail[instrument]) * SAMPLE_RATE));
  /** A vibrato that sets in after a moment. */
  const vibrato = (t: number, rate: number, depth: number, after: number): number =>
    1 + depth * Math.sin(TAU * rate * t) * Math.min(1, Math.max(0, t - after) * 4);
  const glide = (t: number): number => {
    if (note.from === undefined) return frequency(midi);
    const slide = Math.min(1, t / Math.min(0.28, length * 0.6));
    return frequency(note.from + (midi - note.from) * slide);
  };

  switch (instrument) {
    case 'organ': {
      // A cheap electric organ whose pitch never quite settles.
      let phase = 0;
      const drift = random() * TAU;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const wobble =
          1 + 0.006 * Math.sin(TAU * 5.3 * t) + 0.002 * Math.sin(TAU * 0.7 * t + drift);
        phase += (TAU * glide(t) * wobble) / SAMPLE_RATE;
        const tone =
          Math.sin(phase) +
          0.45 * Math.sin(2 * phase) +
          0.2 * Math.sin(3 * phase) +
          0.12 * Math.sin(4 * phase);
        out[i] = 0.5 * tone * hold(t, length, 0.012, 0.11);
      }
      break;
    }
    case 'vibes': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const tremolo = 0.82 + 0.18 * Math.sin(TAU * 4.4 * t);
        const body = Math.sin(TAU * hz * t) * Math.exp(-t * 3.2);
        const bright = (note.soft ? 0.08 : 0.35) * Math.sin(TAU * hz * 4 * t) * Math.exp(-t * 14);
        out[i] = (body + bright) * tremolo * hold(t, length + 0.5, note.soft ? 0.015 : 0.002, 0.4);
      }
      break;
    }
    case 'bass': {
      // Plucked string (Karplus-Strong with a fractional delay).
      const period = SAMPLE_RATE / frequency(midi) - 0.5;
      const size = Math.ceil(period) + 2;
      const line = new Float32Array(size);
      const soften = filter(900, 0.7);
      for (let i = 0; i < size; i++) line[i] = soften(random()).low;
      let previous = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const read = (((i - period) % size) + size) % size;
        const index = Math.floor(read);
        const mix = read - index;
        const value = line[index]! * (1 - mix) + line[(index + 1) % size]! * mix;
        line[i % size] = 0.497 * (value + previous);
        previous = value;
        out[i] = 1.8 * value * hold(t, length, 0.003, 0.1);
      }
      break;
    }
    case 'deep': {
      // The bass under the music: nearly a pure tone, swelling in without a pluck.
      const hz = frequency(midi);
      const partials = [
        [1, 1, 0.9],
        [2, 0.18, 2.5],
        [3, 0.04, 5],
      ] as const;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        let value = 0;
        for (const [h, level, decay] of partials) {
          value += level * Math.sin(TAU * hz * h * t) * Math.exp(-t * decay);
        }
        const swell = t < 0.04 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.04) : 1;
        out[i] = value * swell * Math.max(0, 1 - Math.max(0, t - length) / 0.18);
      }
      break;
    }
    case 'trombone': {
      const osc = saw();
      const lowpass = filter(900, 1.6);
      let body = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const vibrato = 1 + 0.009 * Math.sin(TAU * 5 * t) * Math.min(1, Math.max(0, t - 0.25) * 3);
        const hz = glide(t) * vibrato;
        const open = 350 + 1500 * Math.min(1, t / 0.07) * (0.55 + 0.45 * Math.exp(-t * 2));
        body += (TAU * hz) / SAMPLE_RATE;
        const value = lowpass(osc(hz), open).low + 0.3 * Math.sin(body);
        out[i] = 0.55 * value * hold(t, length, 0.04, 0.12);
      }
      break;
    }
    case 'snap': {
      const bandpass = filter(2100, 2.2);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const second = t > 0.011 ? Math.exp(-(t - 0.011) * 55) : 0;
        out[i] = 1.6 * bandpass(random()).band * (0.5 * Math.exp(-t * 300) + second);
      }
      break;
    }
    case 'kick': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * (48 + 75 * Math.exp(-t * 35))) / SAMPLE_RATE;
        out[i] = Math.sin(phase) * Math.exp(-t * 14) * Math.min(1, t * 800);
      }
      break;
    }
    case 'snare': {
      const bandpass = filter(3200, 0.8);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const rattle = bandpass(random()).band * Math.exp(-t * 22);
        const skin = 0.4 * Math.sin(TAU * 185 * t) * Math.exp(-t * 35);
        out[i] = (rattle + skin) * Math.min(1, t * 1500);
      }
      break;
    }
    case 'hat': {
      const highpass = filter(7000, 0.9);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        out[i] = 0.7 * highpass(random()).high * Math.exp(-t * 60) * Math.min(1, t * 400);
      }
      break;
    }
    case 'tick': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        out[i] = Math.sin(TAU * hz * t) * Math.exp(-t * 55) * Math.min(1, t * 1200);
      }
      break;
    }
    case 'thud': {
      // Card, paper and ballot noises: a low knock under a burst of filtered noise.
      const lowpass = filter(frequency(midi), 0.8);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const paper = lowpass(random()).low * Math.exp(-t / Math.max(0.01, length / 3));
        out[i] = paper * hold(t, length, 0.002, 0.05);
      }
      break;
    }
    case 'tuba': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * glide(t) * (1 - 0.08 * Math.exp(-t * 60))) / SAMPLE_RATE;
        const tone = Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.22 * Math.sin(3 * phase);
        out[i] =
          0.8 *
          Math.tanh(1.6 * tone) *
          hold(t, length, 0.018, 0.09) *
          (0.65 + 0.35 * Math.exp(-t * 6));
      }
      break;
    }
    case 'piano': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        let value = 0;
        // Two strings that are not quite in tune with each other.
        for (const detune of [0.997, 1.004]) {
          for (let h = 1; h < 7; h++) {
            value +=
              (0.5 *
                Math.sin(TAU * hz * detune * h * t * (1 + 0.0004 * h * h)) *
                Math.exp(-t * (2 + h * 1.6))) /
              h ** 1.15;
          }
        }
        out[i] = 0.7 * value * hold(t, length, 0.002, 0.12);
      }
      break;
    }
    case 'clarinet': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * glide(t) * vibrato(t, 4.6, 0.004, 0.15)) / SAMPLE_RATE;
        const [third, fifth, seventh, second] = note.soft
          ? [0.12, 0.02, 0, 0.05]
          : [0.42, 0.2, 0.08, 0.05];
        const tone =
          Math.sin(phase) +
          third * Math.sin(3 * phase) +
          fifth * Math.sin(5 * phase) +
          seventh * Math.sin(7 * phase) +
          second * Math.sin(2 * phase);
        out[i] = 0.55 * tone * hold(t, length, note.soft ? 0.07 : 0.03, 0.08);
      }
      break;
    }
    case 'trumpet': {
      const osc = saw();
      const lowpass = filter(900, 1.2);
      const bandpass = filter(1200, 3);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const open =
          (note.soft ? 500 : 700) +
          (note.soft ? 900 : 2600) * Math.min(1, t / 0.05) * (0.6 + 0.4 * Math.exp(-t * 4));
        const value = 0.9 * lowpass(osc(glide(t) * vibrato(t, 5.6, 0.008, 0.2)), open).low;
        out[i] =
          0.55 *
          (value + (note.soft ? 0.15 : 0.5) * bandpass(value).band) *
          hold(t, length, note.soft ? 0.05 : 0.02, 0.09);
      }
      break;
    }
    case 'celesta': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const bars =
          Math.sin(TAU * hz * t) * Math.exp(-t * 3.4) +
          0.32 * Math.sin(TAU * hz * 3.01 * t) * Math.exp(-t * 7) +
          0.14 * Math.sin(TAU * hz * 6.2 * t) * Math.exp(-t * 18);
        out[i] = 0.8 * bars * Math.min(1, t * 900);
      }
      break;
    }
    case 'violin': {
      // A bowed string: it swells in, and the vibrato follows.
      const osc = saw();
      const body = filter(2600, 0.9);
      const wood = filter(1100, 2.5);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const value = body(osc(glide(t) * vibrato(t, 5.8, 0.009, 0.12))).low;
        out[i] = 0.5 * (value + 0.6 * wood(value).band) * hold(t, length, 0.045, 0.12);
      }
      break;
    }
    case 'theremin': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * glide(t) * vibrato(t, 5.4, 0.014, 0.1)) / SAMPLE_RATE;
        out[i] =
          0.55 * (Math.sin(phase) + 0.12 * Math.sin(2 * phase)) * hold(t, length, 0.14, 0.38);
      }
      break;
    }
    case 'accordion': {
      const first = saw();
      const second = saw();
      const lowpass = filter(2400, 1.2);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const reeds = first(glide(t) * 1.0035) + second(glide(t) * 0.9965);
        out[i] =
          0.42 *
          lowpass(reeds).low *
          hold(t, length, 0.035, 0.1) *
          (0.85 + 0.15 * Math.exp(-t * 5));
      }
      break;
    }
    case 'uke': {
      // A plucked string, brighter than the bass.
      const period = SAMPLE_RATE / frequency(midi) - 0.5;
      const size = Math.ceil(period) + 2;
      const string = new Float32Array(size);
      const soften = filter(3800, 0.7);
      for (let i = 0; i < size; i++) string[i] = soften(random()).low;
      let previous = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const read = (((i - period) % size) + size) % size;
        const index = Math.floor(read);
        const part = read - index;
        const value = string[index]! * (1 - part) + string[(index + 1) % size]! * part;
        string[i % size] = 0.4955 * (value + previous);
        previous = value;
        out[i] = 1.1 * value * hold(t, length, 0.001, 0.3);
      }
      break;
    }
    case 'clop': {
      // Half a coconut on a table.
      const hz = frequency(midi);
      const bandpass = filter(hz, 3);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        out[i] =
          3.5 * bandpass(random() * Math.exp(-t * 180)).band +
          0.7 * Math.sin(TAU * hz * t) * Math.exp(-t * 55);
      }
      break;
    }
    case 'block': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const wood =
          Math.sin(TAU * hz * t) + (note.soft ? 0.15 : 0.5) * Math.sin(TAU * hz * 1.52 * t);
        out[i] = 0.6 * wood * Math.exp(-t * 48) * Math.min(1, t * (note.soft ? 250 : 2000));
      }
      break;
    }
    case 'crash': {
      const highpass = filter(5200, 1.2);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const ring = Math.exp(-t * 3.2) * 0.7 + Math.exp(-t * 30);
        out[i] = 0.6 * highpass(random()).high * ring * hold(t, length, 0.001, 1.4);
      }
      break;
    }
    case 'kazoo': {
      const osc = saw();
      const low = filter(1100, 3);
      const high = filter(2700, 4);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const buzz = Math.tanh(3 * osc(glide(t) * vibrato(t, 6, 0.012, 0.08)));
        const value = low(buzz).band + 0.7 * high(buzz).band + 0.125 * buzz;
        out[i] = 0.5 * value * hold(t, length, 0.02, 0.06);
      }
      break;
    }
    case 'bongo': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * frequency(midi) * (1 + 0.35 * Math.exp(-t * 60))) / SAMPLE_RATE;
        out[i] =
          Math.sin(phase) * Math.exp(-t * 17) * Math.min(1, t * 1500) +
          0.25 * random() * Math.exp(-t * 200);
      }
      break;
    }
    case 'squeak': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * glide(t) * (1 + 0.05 * Math.sin(TAU * 38 * t))) / SAMPLE_RATE;
        const tone = Math.sin(phase) + 0.4 * Math.sin(2 * phase) + 0.15 * random();
        out[i] = 0.5 * tone * hold(t, length, 0.01, 0.03);
      }
      break;
    }
    case 'rip': {
      const bandpass = filter(1500, 3);
      let gate = 1;
      let dust = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        if (i % 90 === 0) gate = random() > -0.2 ? 0.5 + 0.5 * Math.abs(random()) : 0.1;
        dust += (gate - dust) * 0.05;
        const paper = bandpass(random(), 1500 + 3000 * (t / length)).band;
        out[i] = 0.9 * paper * dust * hold(t, length, 0.01, 0.03);
      }
      break;
    }
    case 'honk': {
      const osc = saw();
      const low = filter(950, 3);
      const high = filter(2300, 4);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        const reed = Math.tanh(4 * osc(glide(t)));
        out[i] = 0.55 * (low(reed).band + 0.4 * high(reed).band) * hold(t, length, 0.012, 0.05);
      }
      break;
    }
    case 'whistle': {
      let phase = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        phase += (TAU * glide(t) * vibrato(t, 6, 0.01, 0.1)) / SAMPLE_RATE;
        out[i] = 0.6 * (Math.sin(phase) + 0.06 * random()) * hold(t, length, 0.03, 0.06);
      }
      break;
    }
    case 'gong': {
      const hz = frequency(midi);
      for (let i = 0; i < out.length; i++) {
        const t = i / SAMPLE_RATE;
        let value = 0;
        for (const [ratio, level, decay] of [
          [1, 1, 0.9],
          [1.48, 0.6, 1.3],
          [2.09, 0.5, 1.9],
          [2.76, 0.35, 2.6],
          [4.1, 0.2, 4],
        ] as const) {
          value += level * Math.sin(TAU * hz * ratio * t) * Math.exp(-t * decay);
        }
        out[i] = 0.45 * value * Math.min(1, t * 120);
      }
      break;
    }
  }
  return out;
}

export type Stereo = [Float32Array, Float32Array];

/**
 * Mixes notes into a buffer. With `circular`, whatever rings past the end wraps to the
 * start, so the buffer repeats without a seam.
 */
export function mix(
  notes: Note[],
  samples: number,
  { circular = false, room = 0.14, seed = 1 } = {},
): Stereo {
  const dry: Stereo = [new Float32Array(samples), new Float32Array(samples)];
  notes.forEach((note, n) => {
    const sound = voice(note, seed * 7919 + n * 104_729);
    const start = Math.round(note.at * SAMPLE_RATE);
    const angle = (((note.pan ?? 0) + 1) * Math.PI) / 4;
    const gains = [Math.cos(angle), Math.sin(angle)] as const;
    for (const side of [0, 1] as const) {
      const gain = gains[side] * (note.volume ?? 1);
      const target = dry[side];
      for (let i = 0; i < sound.length; i++) {
        let at = start + i;
        if (at >= samples) {
          if (!circular) break;
          at %= samples;
        }
        target[at] = target[at]! + sound[i]! * gain;
      }
    }
  });
  if (room > 0) reverb(dry, room, circular);
  return dry;
}

/** A few feedback delays. A loop runs through twice so its own tail is already ringing. */
function reverb([left, right]: Stereo, amount: number, circular: boolean): void {
  for (const [side, delays] of [
    [left, [1557, 1617, 1491, 1422]],
    [right, [1580, 1640, 1514, 1445]],
  ] as const) {
    const source = side.slice();
    const wet = new Float32Array(side.length);
    for (const delay of delays) {
      const line = new Float32Array(delay);
      let damped = 0;
      let cursor = 0;
      for (let pass = circular ? 0 : 1; pass < 2; pass++) {
        for (let i = 0; i < source.length; i++) {
          const out = line[cursor]!;
          damped = out * 0.7 + damped * 0.3;
          line[cursor] = source[i]! + damped * 0.72;
          cursor = (cursor + 1) % delay;
          if (pass === 1) wet[i] = wet[i]! + out;
        }
      }
    }
    for (let i = 0; i < side.length; i++) side[i] = source[i]! + (wet[i]! * amount) / delays.length;
  }
}
