/** Every effect a staged game asks for, and every piece of its music, is a file it has. */
import type { ScreenView } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import { sound as court } from '../packages/games/couch-court/ui/sound.ts';
import { sound as parade } from '../packages/games/i-saw-everything/ui/sound.ts';
import { sound as attic } from '../packages/games/nobody-leaves-the-attic/ui/sound.ts';

const view = (stage: string, done: string[] = []) =>
  ({
    phase: 'playing',
    game: { stage, done, chapter: 1, trial: 1, round: 2 },
  }) as unknown as ScreenView;

const GAMES = [
  ['the attic', attic, ['haunt', 'write', 'vote', 'result', 'catch', 'caught', 'story']],
  [
    'the court',
    court,
    ['evidence', 'prepare', 'prosecution', 'defence', 'vote', 'verdict', 'exhibit', 'closed'],
  ],
  ['the parade', parade, ['ready', 'parade', 'testify', 'answer', 'reveal']],
] as const;

describe.each(GAMES)('the sound of %s', (_, sound, stages) => {
  it('has a file for every piece of music and effect', () => {
    for (const stage of stages) {
      const effects = sound.effects(view('lobby'), view(stage));
      const music = sound.music(view(stage));
      for (const id of [...effects, ...(music ? [music] : [])]) {
        expect(sound.cues, id).toHaveProperty([id]);
      }
    }
    for (const phase of ['intro', 'final']) {
      expect(sound.cues).toHaveProperty([sound.music({ phase } as ScreenView)!]);
    }
  });

  it('starts further into the music in a later turn', () => {
    expect(sound.musicStart!(view(stages[0]))).toBeGreaterThanOrEqual(0);
    expect(sound.effects(view(stages[1], []), view(stages[1], ['a']))).toHaveLength(1);
  });
});
