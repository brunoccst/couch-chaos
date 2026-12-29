/** Rule: there is always some sound. Goes through every moment of every game. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MPEGDecoder } from 'mpg123-decoder';
import { describe, expect, it } from 'vitest';
import type { GameDefinition } from '../../packages/core/src/index.ts';
import type { ScreenView } from '../../packages/protocol/src/index.ts';
import type { GameSound } from '../../packages/web/src/game-ui.ts';
import { levelFor, musicFor, SHARED_CUES } from '../../packages/web/src/sound/cues.ts';
import { GAMES } from '../build-packages/games.ts';

const root = join(import.meta.dirname, '../..');
const read = (path: string) => readFileSync(join(root, path));

/** The names in the game's `Stage` type, so that a new stage is checked without being listed. */
function stagesOf(folder: string): string[] {
  const source = read(`${folder}/src/index.ts`).toString();
  const type = /export type Stage =([^;]+);/.exec(source)?.[1] ?? '';
  return [...type.matchAll(/'([^']+)'/g)].map((match) => match[1]!);
}

/** Only what the sound rules look at. */
const view = (phase: ScreenView['phase'], stage: string | null, pause: ScreenView['pause']) =>
  ({
    phase,
    pause,
    game:
      stage === null
        ? null
        : { stage, round: 1, question: 1, turn: 1, chapter: 1, trial: 1, cards: [] },
  }) as unknown as ScreenView;

async function seconds(path: string): Promise<number> {
  const decoder = new MPEGDecoder();
  await decoder.ready;
  const { samplesDecoded, sampleRate } = decoder.decode(read(path));
  decoder.free();
  return samplesDecoded / sampleRate;
}

describe.each(Object.entries(GAMES))('%s', (_, game) => {
  const load = async () =>
    ((await import(join(root, game.folder, 'ui/sound.ts'))) as { sound: GameSound }).sound;

  it('has music at every moment, also when paused', async () => {
    const sound = await load();
    const stages = stagesOf(game.folder);
    expect(stages.length).toBeGreaterThan(0);
    const moments: [ScreenView['phase'], string | null][] = [
      ['lobby', null],
      ['intro', null],
      ['final', null],
      ...stages.map((stage): [ScreenView['phase'], string] => ['playing', stage]),
    ];
    for (const [phase, stage] of moments) {
      for (const pause of [null, 'host'] as const) {
        const now = view(phase, stage, pause);
        const music = musicFor(now, sound);
        const where = `${phase} ${stage ?? ''} ${pause ?? ''}`;
        expect(music && (sound.cues[music] ?? SHARED_CUES[music]), where).toBeTruthy();
        expect(levelFor(now, sound), where).toBeGreaterThan(0);
      }
    }
  });

  it('has introduction music as long as its pages', async () => {
    const sound = await load();
    const { definition } = (await import(join(root, game.folder, 'src/definition.ts'))) as {
      definition: GameDefinition;
    };
    const content = read(game.content).toString();
    const pages = definition.create(content).module.introSteps;
    const id = musicFor(view('intro', null, null), sound)!;
    const needed = pages.reduce((sum, page) => sum + page.durationMs, 0) / 1000;
    expect(await seconds(`${game.folder}/ui/audio/${id}.mp3`)).toBeGreaterThanOrEqual(needed);
    // Each page starts inside the music.
    expect(sound.introStepSeconds * (pages.length - 1)).toBeLessThan(needed);
  });
});
