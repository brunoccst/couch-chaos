import type { GameUi } from '@couch-chaos/web/game-ui';
import { render } from 'preact';

const word = (game: unknown) => (game as { word: string } | null)?.word ?? '';

const ui: GameUi = {
  id: 'tap-first',
  backdrop: () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>',
  howToPlay: () => ['Tap first.'],
  intro: () => ({ art: '', text: '' }),
  moment: () => '',
  drawScreen(element, props) {
    render(props && <h2 data-testid="word">{word(props.view.game)}</h2>, element);
  },
  drawPhone(element, props) {
    const tap = () => props?.send({ type: 'game', id: String(Math.random()), command: 'tap' });
    render(
      props && (
        <button type="button" onClick={tap}>
          {word(props.view.game)}
        </button>
      ),
      element,
    );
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

export default ui;
