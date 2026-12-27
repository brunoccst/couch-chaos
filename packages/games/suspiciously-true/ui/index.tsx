/** Suspiciously True, as the shared pages see it. Plain screens until its art and sound exist. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay, introText } from './how-to.ts';
import { Question } from './phone.tsx';
import { Stage } from './screen.tsx';

export const suspiciouslyTrueUi: GameUi = {
  id: 'suspiciously-true',
  backdrop: () => '',
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: '', text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Question {...props} />, element);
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

export default suspiciouslyTrueUi;
