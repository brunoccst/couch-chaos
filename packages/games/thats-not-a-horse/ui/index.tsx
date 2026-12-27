/** That's Not a Horse, as the shared pages see it. Plain screens until its art and sound exist. */
import { SILENT, type GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import { AUTO, type ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay, introText } from './how-to.ts';
import { Turn } from './phone.tsx';
import { Stage } from './screen.tsx';

export const thatsNotAHorseUi: GameUi = {
  id: 'thats-not-a-horse',
  backdrop: () => '',
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  lengthName: (choice, language) => (choice === AUTO ? TEXTS[language].auto : String(choice)),
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.turn} ${game?.reveal.step}`;
  },
  intro: (stepId, language) => ({ art: '', text: introText(stepId, language) }),
  drawScreen(element, props) {
    render(props && <Stage {...props} />, element);
  },
  drawPhone(element, props) {
    render(props && <Turn {...props} />, element);
  },
  sound: SILENT,
};

export default thatsNotAHorseUi;
