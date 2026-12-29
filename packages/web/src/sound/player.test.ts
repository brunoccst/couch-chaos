import { afterEach, describe, expect, it, vi } from 'vitest';
import { SoundPlayer } from './player.ts';

/** Just enough of Web Audio to see what is asked of the music's volume. */
function fakeAudio() {
  const asked: [value: number, at: number][] = [];
  const context = { currentTime: 10 };
  const node = (log?: typeof asked) => ({
    connect: () => {},
    gain: {
      value: 1,
      cancelScheduledValues: () => log?.splice(0),
      setTargetAtTime: (value: number, at: number) => log?.push([value, at]),
    },
  });
  let gains = 0;
  vi.stubGlobal(
    'AudioContext',
    class {
      state = 'running';
      destination = {};
      get currentTime() {
        return context.currentTime;
      }
      // The third one made is the music's level for the moment.
      createGain = () => node(++gains === 3 ? asked : undefined);
      createBufferSource = () => ({ connect: () => {}, start: () => {} });
      decodeAudioData = () => Promise.resolve({ duration: 2 });
    },
  );
  vi.stubGlobal('fetch', () => Promise.resolve({ arrayBuffer: () => new ArrayBuffer(0) }));
  return { asked, context };
}

afterEach(() => vi.unstubAllGlobals());

describe('the music under other sounds', () => {
  it('drops while a sound plays and comes back when it has ended', async () => {
    const { asked, context } = fakeAudio();
    const player = new SoundPlayer({ pop: { url: 'pop.mp3' } }, {}, () => {});
    player.setLevel(1);
    expect(asked).toEqual([[1, 10]]);
    player.effect('pop');
    await vi.waitFor(() =>
      expect(asked).toEqual([
        [0.25, 10],
        [1, 12],
      ]),
    );
    // A new moment in the middle of the sound does not lift the music early.
    context.currentTime = 11;
    player.setLevel(0.4);
    expect(asked).toEqual([
      [0.25, 11],
      [0.4, 12],
    ]);
    context.currentTime = 13;
    player.setLevel(0.4);
    expect(asked).toEqual([[0.4, 13]]);
  });
});
