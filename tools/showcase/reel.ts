/** Films a page as screenshots, only while something worth seeing happens, and makes an animated WebP. */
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
  private readonly pages: Page[];

  /** More than one page is filmed at once and shown side by side, all at the height of the first. */
  constructor(...pages: Page[]) {
    this.pages = pages;
  }

  /** Films while `action` runs, or for that many milliseconds. */
  async roll(action: number | (() => Promise<unknown>)): Promise<void> {
    let running = true;
    const acting = (typeof action === 'number' ? wait(action) : action()).finally(() => {
      running = false;
    });
    while (running) {
      const began = Date.now();
      const file = `${this.frames.length}.png`;
      await Promise.all(
        this.pages.map((page, i) => page.screenshot({ path: join(this.folder, `${i}-${file}`) })),
      );
      await wait(FRAME_MS - (Date.now() - began));
      this.frames.push({ file, ms: Date.now() - began });
    }
    await acting;
  }

  /** Keeps the last frame on screen for a moment, to be read. */
  hold(ms: number): void {
    this.frames.at(-1)!.ms += ms;
  }

  save(path: string, width = WIDTH): void {
    const inputs = this.pages.flatMap((_, i) => {
      const list = join(this.folder, `${i}.txt`);
      const file = (name: string) => join(this.folder, `${i}-${name}`);
      const lines = this.frames.map((f) => `file '${file(f.file)}'\nduration ${f.ms / 1000}`);
      // The concat demuxer needs the last file twice to keep its duration.
      writeFileSync(list, `${lines.join('\n')}\nfile '${file(this.frames.at(-1)!.file)}'\n`);
      return ['-f', 'concat', '-safe', '0', '-i', list];
    });
    const height = this.pages[0]!.viewportSize()!.height;
    const rows = this.pages.map((page, i) => {
      // A gap to the right of every page but the last.
      const gap = i < this.pages.length - 1 ? 24 : 0;
      const wide = Math.round((page.viewportSize()!.width * height) / page.viewportSize()!.height);
      return `[${i}:v]scale=${wide}:${height},pad=${wide + gap}:${height}:0:0:white[v${i}]`;
    });
    const all = this.pages.map((_, i) => `[v${i}]`).join('');
    const stack = this.pages.length > 1 ? `${all}hstack=inputs=${this.pages.length}` : `${all}null`;
    const filter = `${rows.join(';')};${stack},scale=${width}:-2:flags=lanczos`;
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', ...inputs],
      ...['-filter_complex', filter, '-fps_mode', 'vfr', '-loop', '0'],
      ...['-c:v', 'libwebp_anim', '-quality', '80', '-compression_level', '6', path],
    ]);
    rmSync(this.folder, { recursive: true, force: true });
  }
}
