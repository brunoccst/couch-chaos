/** Have You Seen This Monster?, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import { AUTO, type ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { backdrop, icon, introSvg } from './art.ts';
import { colours } from './colours.ts';
import { howToPlay, introText } from './how-to.ts';
import { Turn } from './phone.tsx';
import { Stage } from './screen.tsx';
import { sound } from './sound.ts';
import './look.css';

export const monsterUi: GameUi = {
  id: 'have-you-seen-this-monster',
  backdrop,
  icon,
  colours,
  scene(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.turn} ${game?.stage === 'together'}`;
  },
  finalTitle: (language) => TEXTS[language].ending,
  together: true,
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  lengthName: (choice, language) => (choice === AUTO ? TEXTS[language].auto : String(choice)),
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.turn}`;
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

export default monsterUi;
