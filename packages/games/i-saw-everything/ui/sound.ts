/** Silent until the game gets its own music and effects. */
import type { GameSound } from '@couch-chaos/web/kit';

export const sound: GameSound = {
  cues: {},
  introStepSeconds: 0,
  layers: {},
  echoes: {},
  music: () => null,
  effects: () => [],
  timed: () => null,
};
