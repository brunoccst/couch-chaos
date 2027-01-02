/** It Was Straight a Minute Ago, as the shared pages see it. */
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

export const towerUi: GameUi = {
  id: 'it-was-straight-a-minute-ago',
  backdrop,
  icon,
  colours,
  scene: (view) => String((view.game as ScreenGame | null)?.tower),
  finalTitle: (language) => TEXTS[language].ending,
  howToPlay,
  lengthLabel: (language) => TEXTS[language].length,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.tower} ${game?.floor}`;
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

export default towerUi;
