import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MPEGDecoder } from 'mpg123-decoder';
import { beforeAll, describe, expect, it } from 'vitest';

import { EFFECTS } from './src/effects.ts';
import { loudness, peak } from './src/loudness.ts';
import {
  buildCues,
  FOLDERS,
  LOOP_PAD,
  renderFiles,
  type Cue,
  type RenderedFile,
} from './src/render.ts';
import { SAMPLE_RATE } from './src/synth.ts';

const root = join(import.meta.dirname, '../..');
let cues: Cue[];
let files: RenderedFile[];
const decoded = new Map<string, Float32Array[]>();

beforeAll(async () => {
  cues = buildCues();
  files = await renderFiles(cues);
  const decoder = new MPEGDecoder();
  await decoder.ready;
  for (const cue of cues) {
    const data = readFileSync(join(root, `${FOLDERS[cue.pack]}/${cue.id}.mp3`));
    const { channelData, samplesDecoded, sampleRate } = decoder.decode(data);
    expect(sampleRate).toBe(SAMPLE_RATE);
    decoded.set(
      cue.id,
      channelData.slice(0, cue.channels.length).map((c) => c.slice(0, samplesDecoded)),
    );
    await decoder.reset();
  }
  decoder.free();
}, 120_000);

describe('rendered audio', () => {
  it('matches the committed files byte for byte', () => {
    // Fails after a change to the score: run `npm run render-audio` and commit the result.
    for (const { path, data } of files) {
      expect(Buffer.from(data).equals(readFileSync(join(root, path))), path).toBe(true);
    }
  });

  it('never clips', () => {
    for (const [id, channels] of decoded) expect(peak(channels), id).toBeLessThan(0.99);
  });

  it('keeps music at an even loudness', () => {
    const targets: Record<string, number> = {
      lobby: -19,
      intro: -18,
      answer: -20,
      'answer-snare': -25,
      vote: -21,
      final: -17,
      ...Object.fromEntries(
        ['case', 'sketch'].flatMap((name) => [
          [`${name}-intro`, -18],
          [`${name}-write`, -20],
          [`${name}-guess`, -21],
          [`${name}-final`, -17],
        ]),
      ),
    };
    for (const [id, target] of Object.entries(targets)) {
      expect(Math.abs(loudness(decoded.get(id)!) - target), id).toBeLessThan(1);
    }
  });

  it('has audible effects', () => {
    for (const id of Object.keys(EFFECTS)) expect(peak(decoded.get(id)!), id).toBeGreaterThan(0.15);
  });

  it('loops without a seam', () => {
    for (const cue of cues.filter((c) => c.loop)) {
      const start = Math.round(cue.loop!.start * SAMPLE_RATE);
      const length = Math.round((cue.loop!.end - cue.loop!.start) * SAMPLE_RATE);
      // The player jumps from the loop end back to the loop start, so the audio around both
      // points must be the same, wherever the decoder's own delay puts it.
      const pad = LOOP_PAD * SAMPLE_RATE;
      for (const channel of cue.channels) {
        const head = channel.subarray(0, 2 * pad);
        expect(head, cue.id).toEqual(channel.subarray(length, length + 2 * pad));
      }
      for (const channel of decoded.get(cue.id)!) {
        let squares = 0;
        for (let i = -2000; i < 4000; i++) {
          squares += (channel[start + i]! - channel[start + length + i]!) ** 2;
        }
        // Only the MP3 encoder's own noise may differ between the two.
        expect(Math.sqrt(squares / 6000), cue.id).toBeLessThan(0.02);
      }
    }
  });

  it('stays under 6 MB in total', () => {
    const total = files.reduce((sum, file) => sum + file.data.length, 0);
    expect(total).toBeLessThan(6 * 1024 * 1024);
  });
});
