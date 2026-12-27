/** Hands Off the Cake, as the shared pages see it. */
import type { GameUi } from '@couch-chaos/web/kit';
import { render } from 'preact';
import type { ScreenGame } from '../src/index.ts';
import { howToPlay, introText } from './how-to.ts';
import { Round } from './phone.tsx';
import { Stage } from './screen.tsx';

export const handsOffTheCakeUi: GameUi = {
  id: 'hands-off-the-cake',
  // Plain until the pastry shop is drawn and composed.
  backdrop: () =>
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice"><rect width="1280" height="800" fill="#7a3550"/></svg>',
  howToPlay,
  moment(view) {
    const game = view.game as ScreenGame | null;
    return `${game?.stage} ${game?.round}`;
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

export default handsOffTheCakeUi;
