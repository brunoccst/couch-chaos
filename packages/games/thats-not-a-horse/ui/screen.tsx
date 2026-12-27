/** The drawing game on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerCards,
  Countdown,
  DoneList,
  LANGUAGE_NAMES,
  Play,
  playerNames,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { Picture } from './canvas.tsx';

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const complete = game.stage === 'reveal' && game.reveal.step >= game.reveal.totalSteps;
  const acting = game.stage === 'draw' || game.stage === 'title' || game.stage === 'guess';

  if (game.stage === 'laughs') {
    return (
      <>
        <h2>{text.funniest}</h2>
        {game.funniest && (
          <p class="prompt" data-testid="funniest">
            {fill(text.laughs, {
              names: playerNames(view, game.funniest.players),
              laughs: String(game.funniest.laughs),
            })}
          </p>
        )}
      </>
    );
  }

  const tally = acting && (
    <p class="tally" data-testid="done">
      {fill(MESSAGES[view.language].doneCount, {
        done: String(game.done.length),
        total: String(game.participants.length),
      })}
    </p>
  );
  const instruction = {
    draw: text.drawNow,
    title: `${text.titleNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`,
    guess: text.findNow,
    reveal: '',
  }[game.stage];

  const picture = game.drawing !== null && (
    <div class="showing">
      <Picture
        class="picture"
        drawing={game.drawing}
        label={fill(text.drawingBy, {
          name: playerNames(view, game.artist ? [game.artist] : []),
        })}
      />
      {game.cards.length > 0 && (
        <AnswerCards view={view} cards={game.cards} lang={game.language} texts={text} />
      )}
    </div>
  );
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  // Beside the titles to choose from, the drawing and the cards need all the width.
  const sided = acting && game.cards.length === 0;

  return (
    <Play
      label={fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}
      wide={game.cards.length > 0}
      left={
        acting && (
          <>
            {/* With nothing to show yet, the time takes the middle. */}
            {picture && clock}
            <p class="instruction">{instruction}</p>
            {!sided && tally}
          </>
        )
      }
      right={
        sided && (
          <>
            {tally}
            <DoneList view={view} done={game.done} />
          </>
        )
      }
    >
      {picture || (acting && clock)}
      {complete && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </Play>
  );
}
