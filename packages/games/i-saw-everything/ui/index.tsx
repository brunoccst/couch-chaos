/** I Saw Everything, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { backdrop, icon, introSvg } from './art.ts';
import { colours } from './colours.ts';
import { howToPlay, introText } from './how-to.ts';
import { Turn } from './phone.tsx';
import { Stage } from './screen.tsx';
import { sound } from './sound.ts';
import './look.css';

export const paradeUi: GameUi = {
  id: 'i-saw-everything',
  backdrop,
  icon,
  colours,
  scene(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.round} ${game?.number} ${game?.stage === 'parade'}`;
  },
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.round} ${game?.number}`;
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

export default paradeUi;
