import type { Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, PlayerView } from '@couch-chaos/protocol';
import { newCommandId } from './connection.ts';
import { Remote } from './remote/remote.tsx';
import { pauseText } from './screen-game.tsx';
import type { GameUi } from './game-ui.ts';
import { Art, Cushion } from './shared/art/art.tsx';
import { GameSlot } from './shared/game-slot.tsx';

interface Props {
  view: PlayerView;
  language: Language;
  text: Messages;
  online: boolean;
  game: GameUi;
  send(message: ClientMessage): void;
}

/** Everything a seated phone shows. */
export function Seated(props: Props) {
  const { view, language, text, online, game, send } = props;
  const intro = view.intro && game.intro(view.intro.stepId, language);

  if (view.phase === 'lobby') {
    return (
      <section>
        <h2>{text.youAreIn}</h2>
        <Cushion seat={view.seat} class="mine" />
        <p class="name">{view.name}</p>
        {view.remote ? <Remote {...props} /> : <p>{text.lookAtScreen}</p>}
      </section>
    );
  }

  return (
    <section>
      <Cushion
        seat={view.seat}
        mood={view.pause ? 'asleep' : view.rank === 1 ? 'cheer' : 'idle'}
        class="mine"
      />
      <p class="name">{view.name}</p>
      {view.pause && (
        <p class="banner" role="status">
          {pauseText(view, text)}
        </p>
      )}
      {view.intro && intro && (
        <>
          <Art class="intro-art" svg={intro.art} />
          <p data-testid="intro-step">{intro.text}</p>
          <button
            type="button"
            disabled={!online || view.intro.ready.includes(view.playerId)}
            onClick={() => send({ type: 'ready', id: newCommandId() })}
          >
            {text.gotIt}
          </button>
        </>
      )}
      {view.game !== null && (
        <GameSlot
          draw={(element, empty) =>
            game.drawPhone(element, empty ? null : { view, language, online, send })
          }
        />
      )}
      {view.phase === 'final' && (
        <h2>
          {game.together
            ? game.finalTitle?.(language)
            : fill(text.yourPlace, { rank: String(view.rank) })}
        </h2>
      )}
      {view.phase !== 'intro' && (
        <p data-testid="score">{fill(text.yourScore, { score: String(view.score) })}</p>
      )}
      {view.remote && <Remote {...props} />}
    </section>
  );
}
