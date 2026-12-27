/** Turns the score into mastered sample buffers and MP3 files. */
import { createMp3Encoder } from 'wasm-media-encoders';

import { effectCues, loopCue, type Cue } from './cue.ts';
import { SCORES } from './games/index.ts';
import * as music from './music.ts';
import { SAMPLE_RATE } from './synth.ts';

export { LOOP_PAD, type Cue } from './cue.ts';

export function buildCues(): Cue[] {
  return [
    loopCue('lobby', 'shared', music.lobbyLoop(), -19, 1, music.BARS * music.BAR),
    ...effectCues('shared', (id) => id.startsWith('pop-') || id === 'page-flip' || id === 'cheer'),
    ...SCORES.flatMap((score) => score.cues()),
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
  ...Object.fromEntries(SCORES.map(({ pack }) => [pack, `packages/${pack}/ui/audio`])),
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
    const score = SCORES.find((candidate) => candidate.pack === pack);
    const manifest = {
      bpm: score?.bpm ?? 60 / music.BEAT,
      barSeconds: score?.barSeconds ?? music.BAR,
      introStepSeconds: score?.introStepSeconds ?? music.INTRO_STEP,
      ...(score?.sectionSeconds ? { sectionSeconds: score.sectionSeconds } : {}),
      cues: list,
    };
    files.push({
      path: `${folder}/cues.json`,
      data: new TextEncoder().encode(`${JSON.stringify(manifest, null, 2)}\n`),
    });
  }
  return files;
}
