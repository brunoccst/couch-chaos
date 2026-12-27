/** What a page adds around a running game so that the game can bring its own look. */
import type { GameUi } from '../game-ui.ts';

/** Attributes for the page that shows the game. Its stylesheet is scoped to `data-game`. */
export function gameLook(game: GameUi) {
  return {
    'data-game': game.id,
    style: Object.fromEntries(
      Object.entries(game.colours ?? {}).map(([name, value]) => [`--${name}`, value]),
    ),
  };
}

/**
 * Flat shapes over the page that move out of the way when a new scene begins. The game's
 * stylesheet draws and moves them; without one they are never shown.
 */
export function SceneChange({ scene }: { scene: string }) {
  // A new key starts the animation again.
  return (
    <div key={scene} class="scene-change" aria-hidden="true">
      <i />
      <i />
    </div>
  );
}
