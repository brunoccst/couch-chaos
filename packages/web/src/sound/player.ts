/** Plays the bundled audio with Web Audio. If a file cannot be played, the game stays silent. */
import manifest from '../shared/audio/cues.json';
import type { Music, SoundLog } from './cues.ts';

const URLS = import.meta.glob<string>(['../shared/audio/*.mp3', '../games/*/audio/*.mp3'], {
  eager: true,
  query: '?url',
  import: 'default',
});

const CUES: Record<string, { file: string; loop?: { start: number; end: number } }> = manifest.cues;

/** `../games/bad-answers/audio/vote.mp3` is the file `games/bad-answers/audio/vote.mp3`. */
const url = (id: string): string | undefined => URLS[`../${CUES[id]?.file}`];

const FADE_SECONDS = 0.25;
/** How far the music drops while a voice speaks. No voices are recorded yet. */
const DUCKED = 0.3;

export interface Volumes {
  music: number;
  effects: number;
  muted: boolean;
}

interface Playing {
  id: Music;
  source: AudioBufferSourceNode;
  gain: GainNode;
  layer?: GainNode;
  layerSource?: AudioBufferSourceNode;
}

export class SoundPlayer {
  readonly log: SoundLog = { music: null, snare: false, effects: [] };
  private readonly context = new AudioContext();
  private readonly master = this.context.createGain();
  private readonly music = this.context.createGain();
  private readonly duck = this.context.createGain();
  private readonly effects = this.context.createGain();
  private readonly voice = this.context.createGain();
  private readonly buffers = new Map<string, Promise<AudioBuffer | null>>();
  private playing: Playing | null = null;
  private musicOffset = 0;

  constructor(onState: (running: boolean) => void) {
    this.master.connect(this.context.destination);
    this.duck.connect(this.master);
    this.music.connect(this.duck);
    this.effects.connect(this.master);
    this.voice.connect(this.master);
    this.context.onstatechange = () => onState(this.context.state === 'running');
  }

  get running(): boolean {
    return this.context.state === 'running';
  }

  /** Browsers only allow this after a click or a key press. */
  resume(): void {
    void this.context.resume().catch(() => {});
  }

  close(): void {
    void this.context.close().catch(() => {});
  }

  setVolumes({ music, effects, muted }: Volumes): void {
    this.music.gain.value = music;
    this.effects.gain.value = effects;
    this.master.gain.value = muted ? 0 : 1;
  }

  /** `offset` is how far into the piece the game already is. */
  setMusic(id: Music | null, offset = 0): void {
    if (this.log.music === id) return;
    this.log.music = id;
    this.log.snare = false;
    this.musicOffset = offset;
    this.stopMusic();
    if (id) void this.startMusic(id);
  }

  setSnare(on: boolean): void {
    if (this.log.snare === on) return;
    this.log.snare = on;
    this.playing?.layer?.gain.setTargetAtTime(on ? 1 : 0, this.context.currentTime, 0.05);
  }

  effect(id: string): void {
    this.log.effects.push(id);
    if (this.log.effects.length > 100) this.log.effects.shift();
    // A blocked context would save effects up and play them all at once later.
    if (!this.running) return;
    void this.load(id).then((buffer) => {
      if (buffer) this.source(buffer, this.effects).start();
    });
  }

  /** For recorded voices later: plays a clip with the music turned down under it. */
  speak(buffer: AudioBuffer): void {
    const clip = this.source(buffer, this.voice);
    this.duck.gain.setTargetAtTime(DUCKED, this.context.currentTime, 0.1);
    clip.onended = () => this.duck.gain.setTargetAtTime(1, this.context.currentTime, 0.3);
    clip.start();
  }

  private source(buffer: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(to);
    return source;
  }

  private load(id: string): Promise<AudioBuffer | null> {
    let buffer = this.buffers.get(id);
    if (!buffer) {
      const address = url(id);
      buffer = !address
        ? Promise.resolve(null)
        : fetch(address)
            .then((response) => response.arrayBuffer())
            .then((data) => this.context.decodeAudioData(data))
            .catch(() => null);
      this.buffers.set(id, buffer);
    }
    return buffer;
  }

  private async startMusic(id: Music): Promise<void> {
    const layered = id === 'answer';
    const [buffer, snare] = await Promise.all([
      this.load(id),
      layered ? this.load('answer-snare') : null,
    ]);
    // Only the current piece stays decoded, because a loop takes about 14 MB.
    for (const key of this.buffers.keys()) {
      if (CUES[key]?.loop && key !== id && key !== 'answer-snare') this.buffers.delete(key);
    }
    if (!buffer || this.log.music !== id || this.playing) return;

    const loop = CUES[id]?.loop;
    const start = this.context.currentTime + 0.05;
    const offset = loop ? loop.start : Math.min(this.musicOffset, buffer.duration);
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + FADE_SECONDS);
    gain.connect(this.music);

    const begin = (data: AudioBuffer, to: AudioNode): AudioBufferSourceNode => {
      const source = this.source(data, to);
      if (loop) {
        source.loop = true;
        source.loopStart = loop.start;
        source.loopEnd = loop.end;
      }
      source.start(start, offset);
      return source;
    };
    this.playing = { id, source: begin(buffer, gain), gain };
    if (snare) {
      const layer = this.context.createGain();
      layer.gain.value = this.log.snare ? 1 : 0;
      layer.connect(gain);
      this.playing.layer = layer;
      this.playing.layerSource = begin(snare, layer);
    }
  }

  private stopMusic(): void {
    const old = this.playing;
    if (!old) return;
    this.playing = null;
    const now = this.context.currentTime;
    old.gain.gain.cancelScheduledValues(now);
    old.gain.gain.setValueAtTime(old.gain.gain.value, now);
    old.gain.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
    old.source.stop(now + FADE_SECONDS);
    old.layerSource?.stop(now + FADE_SECONDS);
  }
}
