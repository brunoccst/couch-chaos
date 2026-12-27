/** Suspiciously True, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { introSvg } from './art/intro.ts';
import { iconSvg } from './art/icon.ts';
import { stageSvg } from './art/stage.ts';
import { colours } from './colours.ts';
import './office.css';
import { howToPlay, introText } from './how-to.ts';
import { sound } from './sound.ts';
import { Question } from './phone.tsx';
import { Stage } from './screen.tsx';

export const suspiciouslyTrueUi: GameUi = {
  id: 'suspiciously-true',
  backdrop: stageSvg,
  icon: iconSvg,
  colours,
  scene(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.question}`;
  },
  finalTitle: (language) => TEXTS[language].caseClosed,
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: introSvg(stepId), text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Question {...props} />, element);
  },
  sound,
};

export default suspiciouslyTrueUi;
