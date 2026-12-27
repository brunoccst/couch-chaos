/** That Wasn’t Me, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { iconSvg } from './art/icon.ts';
import { introSvg } from './art/intro.ts';
import { stageSvg } from './art/stage.ts';
import { colours } from './colours.ts';
import { howToPlay, introText } from './how-to.ts';
import { Round } from './phone.tsx';
import { Stage } from './screen.tsx';
import './style.css';

export const thatWasntMeUi: GameUi = {
  id: 'that-wasnt-me',
  backdrop: stageSvg,
  icon: iconSvg,
  colours,
  scene(view) {
    const game = view.game as ScreenGame | null;
    return `${view.phase} ${game?.question}`;
  },
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.question} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: introSvg(stepId), text: introText(stepId, language) }),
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
