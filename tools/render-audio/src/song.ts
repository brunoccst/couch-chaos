/** Writes notes bar by bar, in a game's own tempo and metre. */
import { pitch } from './music.ts';
import { SAMPLE_RATE, type Instrument, type Note } from './synth.ts';

export function song(bpm: number, beatsPerBar: number) {
  // Rounded to whole samples, so that a loop is exactly as long as its bars.
  const beat = Math.round((SAMPLE_RATE * 60) / bpm) / SAMPLE_RATE;
  const bar = beat * beatsPerBar;

  const at = (
    instrument: Instrument,
    barNumber: number,
    beatNumber: number,
    extra: Partial<Note> & { name?: string; beats?: number } = {},
  ): Note => {
    const { name, beats = 0.25, ...rest } = extra;
    return {
      instrument,
      at: (barNumber * beatsPerBar + beatNumber) * beat,
      length: beats * beat,
      ...(name ? { midi: pitch(name) } : {}),
      ...rest,
    };
  };

  /**
   * One bar per line, as "note:beats", with "-" for a rest and "a>b" for a slide. Each line
   * has to fill its bar.
   */
  const tune = (
    instrument: Instrument,
    lines: readonly string[],
    volume: number,
    { pan = 0, gap = 0.88, from = 0, octave = 0 } = {},
  ): Note[] =>
    lines.flatMap((text, barNumber) => {
      let position = 0;
      const notes: Note[] = [];
      for (const token of text.trim().split(/\s+/)) {
        const [name, beats] = token.split(':') as [string, string];
        const length = Number(beats);
        if (name !== '-') {
          const [first, second] = name.split('>') as [string, string | undefined];
          notes.push({
            instrument,
            at: ((from + barNumber) * beatsPerBar + position) * beat,
            length: length * beat * gap,
            midi: pitch(second ?? first) + 12 * octave,
            ...(second ? { from: pitch(first) + 12 * octave } : {}),
            volume,
            pan,
          });
        }
        position += length;
      }
      if (Math.abs(position - beatsPerBar) > 0.03) {
        throw new Error(`A bar of ${position} beats: ${text}`);
      }
      return notes;
    });

  /** Notes for each of `count` bars, starting at bar `from`. */
  const bars = (count: number, make: (barNumber: number, index: number) => Note[], from = 0) =>
    Array.from({ length: count }, (_, i) => make(from + i, i)).flat();

  return { beat, bar, at, tune, bars };
}

/** One note of an effect, at a time in seconds. */
export const note = (
  instrument: Instrument,
  at: number,
  name: string,
  length: number,
  volume = 1,
  from?: string,
): Note => ({
  instrument,
  at,
  length,
  volume,
  midi: pitch(name),
  ...(from ? { from: pitch(from) } : {}),
});
