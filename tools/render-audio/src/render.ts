/** Turns the score into mastered sample buffers and MP3 files. */
import { createMp3Encoder } from 'wasm-media-encoders';

import { EFFECTS } from './effects.ts';
import { loudness, peak } from './loudness.ts';
import * as music from './music.ts';
import { mix, SAMPLE_RATE, type Note, type Stereo } from './synth.ts';

/** Extra music on both sides of the loop points, to hide the MP3 encoder's silence. */
export const LOOP_PAD = 1;

export interface Cue {
  /** Stable id, used by the presentation packs. */
  id: string;
  /** Who owns the file: the shared pages or one game. */
  pack: 'shared' | 'games/bad-answers' | 'games/suspiciously-true' | 'games/thats-not-a-horse';
  channels: Float32Array[];
  /** Loop points in seconds, for cues that repeat. */
  loop?: { start: number; end: number };
}

/** Scales to the target and rounds off anything that would clip. */
function master(channels: Stereo, gain: number): Stereo {
  return channels.map((channel) =>
    channel.map((sample) => {
      const value = sample * gain;
      const size = Math.abs(value);
      if (size <= 0.7) return value;
      return Math.sign(value) * (0.7 + 0.18 * Math.tanh((size - 0.7) / 0.18));
    }),
  ) as Stereo;
}

function loopCue(
  id: string,
  pack: Cue['pack'],
  notes: Note[],
  target: number,
  seed: number,
  bars = music.BARS,
): Cue {
  const length = Math.round(bars * music.BAR * SAMPLE_RATE);
  const raw = mix(notes, length, { circular: true, seed });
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

export function buildCues(): Cue[] {
  const bad = 'games/bad-answers';
  const intro = mix(
    music.introMusic(),
    Math.round((music.INTRO_BARS * music.BAR + 1) * SAMPLE_RATE),
    {
      seed: 6,
    },
  );
  const effects = Object.entries(EFFECTS).map(([id, effect], i): Cue => {
    const raw = mix(effect.notes, Math.round(effect.seconds * SAMPLE_RATE), {
      room: effect.room ?? 0.1,
      seed: 100 + i,
    });
    const mono = raw[0].map((sample, n) => (sample + raw[1][n]!) / 2);
    const gain = (effect.level ?? 0.6) / peak([mono]);
    // A short fade so no file ends on a step.
    const fade = Math.round(0.02 * SAMPLE_RATE);
    const channel = mono.map(
      (sample, n) => sample * gain * Math.min(1, (mono.length - 1 - n) / fade),
    );
    const shared = id.startsWith('pop-') || id === 'page-flip' || id === 'cheer';
    return { id, pack: shared ? 'shared' : bad, channels: [channel] };
  });
  return [
    loopCue('lobby', 'shared', music.lobbyLoop(), -19, 1),
    { id: 'intro', pack: bad, channels: master(intro, 10 ** ((-18 - loudness(intro)) / 20)) },
    loopCue('answer', bad, music.answerLoop(), -20, 2),
    loopCue('answer-snare', bad, music.answerSnare(), -25, 3),
    loopCue('vote', bad, music.voteLoop(), -21, 4),
    loopCue('final', bad, music.finalLoop(), -17, 5),
    ...effects,
    ...guessingCues('games/suspiciously-true', 'case', effects, [
      music.caseIntro(),
      music.caseWrite(),
      music.caseGuess(),
      music.caseFinal(),
    ]),
    ...guessingCues('games/thats-not-a-horse', 'sketch', effects, [
      music.sketchIntro(),
      music.sketchWrite(),
      music.sketchGuess(),
      music.sketchFinal(),
    ]),
  ];
}

/** The effects a guessing game uses, which travel in its own package. */
const GUESSING_EFFECTS = [
  'ballot-drop',
  'card-deal',
  'card-slap',
  'card-turn',
  'drum-roll',
  'fanfare',
  'player-done',
  'point-tick',
  'vote-land',
  'win-sting',
];

function guessingCues(pack: Cue['pack'], name: string, effects: Cue[], tunes: Note[][]): Cue[] {
  const [introNotes, write, guess, final] = tunes as [Note[], Note[], Note[], Note[]];
  const intro = mix(introNotes, Math.round((music.INTRO_BARS * music.BAR + 1) * SAMPLE_RATE), {
    seed: 7,
  });
  return [
    {
      id: `${name}-intro`,
      pack,
      channels: master(intro, 10 ** ((-18 - loudness(intro)) / 20)),
    },
    loopCue(`${name}-write`, pack, write, -20, 8, music.SHORT_BARS),
    loopCue(`${name}-guess`, pack, guess, -21, 9, music.SHORT_BARS),
    loopCue(`${name}-final`, pack, final, -17, 10, music.SHORT_BARS),
    ...effects
      .filter((effect) => GUESSING_EFFECTS.includes(effect.id))
      .map((effect) => ({ ...effect, pack })),
  ];
}

export async function encode(channels: Float32Array[]): Promise<Uint8Array> {
  const encoder = await createMp3Encoder();
  const stereo = channels.length === 2;
  encoder.configure({
    sampleRate: SAMPLE_RATE,
    channels: stereo ? 2 : 1,
    bitrate: stereo ? 112 : 96,
  });
  // The encoder reuses its output buffer, so copy each piece.
  const body = encoder.encode(channels as [Float32Array] | [Float32Array, Float32Array]).slice();
  const end = encoder.finalize().slice();
  const out = new Uint8Array(body.length + end.length);
  out.set(body);
  out.set(end, body.length);
  return out;
}

export interface RenderedFile {
  /** Path from the repository root, with forward slashes. */
  path: string;
  data: Uint8Array;
}

/** Where each owner's audio and cue list live, from the repository root. */
export const FOLDERS: Record<Cue['pack'], string> = {
  shared: 'packages/web/src/shared/audio',
  'games/bad-answers': 'packages/games/bad-answers/ui/audio',
  'games/suspiciously-true': 'packages/games/suspiciously-true/ui/audio',
  'games/thats-not-a-horse': 'packages/games/thats-not-a-horse/ui/audio',
};

/** Every file the tool owns, including the cue lists the sound player reads. */
export async function renderFiles(cues = buildCues()): Promise<RenderedFile[]> {
  const files: RenderedFile[] = [];
  for (const [pack, folder] of Object.entries(FOLDERS)) {
    const list: Record<string, { file: string; loop?: { start: number; end: number } }> = {};
    for (const cue of cues.filter((candidate) => candidate.pack === pack)) {
      const file = `${cue.id}.mp3`;
      files.push({ path: `${folder}/${file}`, data: await encode(cue.channels) });
      list[cue.id] = { file, ...(cue.loop ? { loop: cue.loop } : {}) };
    }
    const manifest = {
      bpm: 60 / music.BEAT,
      barSeconds: music.BAR,
      introStepSeconds: music.INTRO_STEP,
      cues: list,
    };
    files.push({
      path: `${folder}/cues.json`,
      data: new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`),
    });
  }
  return files;
}
