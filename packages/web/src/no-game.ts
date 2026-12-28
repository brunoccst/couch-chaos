import type { GameUi } from './game-ui.ts';

/** What the lobby shows while no game is installed. */
export const NO_GAME: GameUi = {
  id: '',
  backdrop: () => '',
  howToPlay: () => [],
  moment: () => '',
  intro: () => ({ art: '', text: '' }),
  drawScreen: () => {},
  drawPhone: () => {},
  sound: {
    cues: {},
    introStepSeconds: 0,
    layers: {},
    echoes: {},
    music: () => null,
    effects: () => [],
    timed: () => null,
  },
};
