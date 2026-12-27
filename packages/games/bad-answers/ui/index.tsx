/** Bad Answers Only, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { introSvg } from './art/intro.ts';
import { stageSvg } from './art/stage.ts';
import { howToPlay, introText } from './how-to.ts';
import { Round } from './phone.tsx';
import { Stage } from './screen.tsx';
import { sound } from './sound.ts';

export const badAnswersUi: GameUi = {
  id: 'bad-answers',
  backdrop: stageSvg,
  howToPlay,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: introSvg(stepId), text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Round {...props} />, element);
  },
  sound,
};

export default badAnswersUi;
