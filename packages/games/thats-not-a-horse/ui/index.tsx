/** That's Not a Horse, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import { AUTO, type ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { introSvg } from './art/intro.ts';
import { stageSvg } from './art/stage.ts';
import { howToPlay, introText } from './how-to.ts';
import { sound } from './sound.ts';
import { Turn } from './phone.tsx';
import { Stage } from './screen.tsx';

export const thatsNotAHorseUi: GameUi = {
  id: 'thats-not-a-horse',
  backdrop: stageSvg,
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  lengthName: (choice, language) => (choice === AUTO ? TEXTS[language].auto : String(choice)),
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.turn} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: introSvg(stepId), text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Turn {...props} />, element);
  },
  sound,
};

export default thatsNotAHorseUi;
