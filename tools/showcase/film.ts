/**
 * Films pages as video together with what the game really plays. The picture comes from the
 * browser's screencast, and the sound is recorded from the page's own Web Audio output.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { BrowserContext, CDPSession, Page } from '@playwright/test';
import { wait as pause } from './reel.ts';

const FPS = 20;

interface Recording {
  /** When it began, in milliseconds since 1970. */
  from: number;
  parts: Buffer[];
}

type Ears = Window & {
  /** Hands a piece of recorded sound to this process, as base64. */
  heard(id: string, from: number, data: string): Promise<void>;
  stopListening?: () => Promise<unknown>;
};

/** What each context has played, kept here so that it outlives a reload of the page. */
const sounds = new WeakMap<BrowserContext, Map<string, Recording>>();

/**
 * Records everything that any page of this context sends to its speakers. Call it before the
 * page loads.
 */
export async function listen(context: BrowserContext): Promise<void> {
  const recordings = new Map<string, Recording>();
  sounds.set(context, recordings);
  await context.exposeBinding('heard', (_, id: string, from: number, data: string) => {
    const recording = recordings.get(id) ?? { from, parts: [] };
    recording.parts.push(Buffer.from(data, 'base64'));
    recordings.set(id, recording);
  });
  await context.addInitScript(() => {
    const taps = new Map<BaseAudioContext, MediaStreamAudioDestinationNode>();
    const stops: (() => Promise<void>)[] = [];
    const connect = AudioNode.prototype.connect as (...args: unknown[]) => AudioNode;
    const tap = (context: AudioContext): MediaStreamAudioDestinationNode => {
      const found = taps.get(context);
      if (found) return found;
      const out = context.createMediaStreamDestination();
      taps.set(context, out);
      const recorder = new MediaRecorder(out.stream, { audioBitsPerSecond: 160_000 });
      const id = crypto.randomUUID();
      let from = 0;
      let sent = Promise.resolve();
      recorder.ondataavailable = (event) => {
        sent = sent.then(
          () =>
            new Promise<void>((done) => {
              const reader = new FileReader();
              reader.onload = () =>
                void (window as unknown as Ears)
                  .heard(id, from, String(reader.result).split(',')[1] ?? '')
                  .then(done);
              reader.readAsDataURL(event.data);
            }),
        );
      };
      recorder.onstart = () => (from = Date.now());
      // In short pieces, so that little is lost when the page reloads.
      recorder.start(250);
      stops.push(
        () =>
          new Promise((done) => {
            if (recorder.state === 'inactive') return void sent.then(done);
            recorder.onstop = () => void sent.then(done);
            recorder.stop();
          }),
      );
      return out;
    };
    AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
      if (args[0] instanceof AudioDestinationNode) {
        connect.call(this, tap(this.context as AudioContext));
      }
      return connect.apply(this, args);
    } as AudioNode['connect'];
    (window as unknown as Ears).stopListening = () => Promise.all(stops.map((stop) => stop()));
  });
}

interface Shot {
  file: string;
  /** Milliseconds since 1970. */
  at: number;
}

export class Film {
  private readonly folder = mkdtempSync(join(tmpdir(), 'couch-chaos-film-'));
  private readonly pages: Page[];
  private readonly shots: Shot[][] = [];
  private readonly sessions: CDPSession[] = [];
  private from = 0;

  /** The first page is the one that is heard. All are shown side by side at its height. */
  constructor(...pages: Page[]) {
    this.pages = pages;
  }

  async start(): Promise<void> {
    for (const [i, page] of this.pages.entries()) {
      const shots: Shot[] = [];
      this.shots.push(shots);
      const session = await page.context().newCDPSession(page);
      this.sessions.push(session);
      session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
        const file = join(this.folder, `${i}-${shots.length}.jpg`);
        writeFileSync(file, Buffer.from(data, 'base64'));
        shots.push({ file, at: metadata.timestamp! * 1000 });
        void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
      });
      const { width, height } = page.viewportSize()!;
      // A still picture to begin with, since the screencast only sends changes.
      const first = join(this.folder, `${i}-first.jpg`);
      await page.screenshot({ path: first, type: 'jpeg', quality: 92 });
      shots.push({ file: first, at: Date.now() });
      await session.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 92,
        maxWidth: width,
        maxHeight: height,
      });
    }
    this.from = Date.now();
  }

  /**
   * Writes `<path>.mp4` with sound, `<path>.webp` without and `<path>-poster.webp`, the last
   * picture, and returns their sizes.
   */
  async save(path: string, height = 600): Promise<string> {
    const to = Date.now();
    for (const session of this.sessions) await session.send('Page.stopScreencast');
    await this.pages[0]!.evaluate(() => (window as unknown as Ears).stopListening!());
    const recordings = [...(sounds.get(this.pages[0]!.context())?.values() ?? [])];
    const seconds = (to - this.from) / 1000;

    const inputs: string[] = [];
    const filters: string[] = [];
    for (const [i, shots] of this.shots.entries()) {
      const list = join(this.folder, `${i}.txt`);
      const lines = shots.map((shot, n) => {
        const next = shots[n + 1]?.at ?? to;
        const lasts = Math.max(0.001, (next - Math.max(shot.at, this.from)) / 1000);
        return `file '${shot.file}'\nduration ${lasts.toFixed(3)}`;
      });
      writeFileSync(list, `${lines.join('\n')}\nfile '${shots.at(-1)!.file}'\n`);
      inputs.push('-f', 'concat', '-safe', '0', '-i', list);
      const { width, height: tall } = this.pages[i]!.viewportSize()!;
      const wide = Math.round((width * height) / tall / 2) * 2;
      // A gap to the right of every page but the last.
      const gap = i < this.pages.length - 1 ? 16 : 0;
      filters.push(
        `[${i}:v]fps=${FPS},scale=${wide}:${height},setsar=1,pad=${wide + gap}:${height}:0:0:white[v${i}]`,
      );
    }
    const all = this.pages.map((_, i) => `[v${i}]`).join('');
    filters.push(
      this.pages.length > 1 ? `${all}hstack=inputs=${this.pages.length}[v]` : `${all}null[v]`,
    );

    if (!recordings.length) throw new Error('The page played nothing that could be recorded.');
    for (const [i, { from, parts }] of recordings.entries()) {
      const file = join(this.folder, `sound-${i}.webm`);
      writeFileSync(file, Buffer.concat(parts));
      const late = Math.round(from - this.from);
      // Cut or delayed, so that it starts where the picture does.
      const shift =
        late > 0 ? `adelay=${late}:all=1` : `atrim=start=${-late / 1000},asetpts=PTS-STARTPTS`;
      filters.push(`[${this.pages.length + i}:a]${shift}[a${i}]`);
      inputs.push('-i', file);
    }
    const mixed = recordings.map((_, i) => `[a${i}]`).join('');
    // Padded to the length of the picture and no further, or ffmpeg can go on for ever.
    filters.push(
      `${mixed}amix=inputs=${recordings.length}:normalize=0,apad=whole_dur=${seconds.toFixed(3)}[a]`,
    );

    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', ...inputs, '-filter_complex', filters.join(';')],
      ...['-map', '[v]', '-map', '[a]', '-t', seconds.toFixed(3)],
      ...['-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p'],
      ...['-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', `${path}.mp4`],
    ]);
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-i', `${path}.mp4`, '-an', '-vf', 'fps=8,scale=800:-2'],
      ...['-c:v', 'libwebp_anim', '-quality', '70', '-compression_level', '6', '-loop', '0'],
      `${path}.webp`,
    ]);
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-sseof', '-1', '-i', `${path}.mp4`, '-frames:v', '1'],
      ...['-c:v', 'libwebp', '-quality', '80', `${path}-poster.webp`],
    ]);
    rmSync(this.folder, { recursive: true, force: true });
    const size = (file: string) => `${Math.round(statSync(file).size / 1024)} KB`;
    return `${seconds.toFixed(0)} s: mp4 ${size(`${path}.mp4`)}, webp ${size(`${path}.webp`)}`;
  }
}

/** A film that begins with the first thing worth seeing and runs on until it is saved. */
export class Tape {
  private readonly film: Film;
  private rolling = false;

  constructor(...pages: Page[]) {
    this.film = new Film(...pages);
  }

  async start(): Promise<void> {
    if (this.rolling) return;
    this.rolling = true;
    await this.film.start();
  }

  /** Films while `action` runs, or for that many milliseconds. */
  async roll(action: number | (() => Promise<unknown>)): Promise<void> {
    await this.start();
    await (typeof action === 'number' ? pause(action) : action());
  }

  /** Keeps the last picture on screen for a moment, saves, and says how large it came out. */
  async save(path: string, holdMs = 2500): Promise<void> {
    await pause(holdMs);
    console.log(await this.film.save(path));
  }
}
