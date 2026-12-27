/** That Wasn’t Me, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay, introText } from './how-to.ts';
import { Round } from './phone.tsx';
import { Stage } from './screen.tsx';

export const thatWasntMeUi: GameUi = {
  id: 'that-wasnt-me',
  // Plain until the masked ball is drawn and composed.
  backdrop: () =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice"><rect width="1280" height="800" fill="#1d2a52"/></svg>',
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.question} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: '', text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Round {...props} />, element);
  },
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

export default thatWasntMeUi;
