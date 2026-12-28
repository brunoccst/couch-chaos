/** Films a page as screenshots, only while something worth seeing happens, and makes a GIF. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const WIDTH = 640;
const FRAME_MS = 140;

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

export class Reel {
  private readonly folder = mkdtempSync(join(tmpdir(), 'couch-chaos-reel-'));
  private readonly frames: { file: string; ms: number }[] = [];
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /** Films while `action` runs, or for that many milliseconds. */
  async roll(action: number | (() => Promise<unknown>)): Promise<void> {
    let running = true;
    const acting = (typeof action === 'number' ? wait(action) : action()).finally(() => {
      running = false;
    });
    while (running) {
      const began = Date.now();
      const file = join(this.folder, `${this.frames.length}.png`);
      await this.page.screenshot({ path: file });
      await wait(FRAME_MS - (Date.now() - began));
      this.frames.push({ file, ms: Date.now() - began });
    }
    await acting;
  }

  /** Keeps the last frame on screen for a moment, to be read. */
  hold(ms: number): void {
    this.frames.at(-1)!.ms += ms;
  }

  save(path: string): void {
    const list = join(this.folder, 'frames.txt');
    const lines = this.frames.map((f) => `file '${f.file}'\nduration ${f.ms / 1000}`);
    // The concat demuxer needs the last file twice to keep its duration.
    writeFileSync(list, `${lines.join('\n')}\nfile '${this.frames.at(-1)!.file}'\n`);
    const filter = `scale=${WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`;
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list],
      ...['-vf', filter, '-fps_mode', 'vfr', '-loop', '0', path],
    ]);
    rmSync(this.folder, { recursive: true, force: true });
  }
}
