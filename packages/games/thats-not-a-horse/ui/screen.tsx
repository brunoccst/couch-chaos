/** The drawing game on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerCards,
  Countdown,
  Cushion,
  LANGUAGE_NAMES,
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

  const instruction = {
    draw: text.drawNow,
    title: `${text.titleNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`,
    guess: text.findNow,
    reveal: '',
  }[game.stage];

  return (
    <>
      <p>{fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}</p>
      {acting && (
        <div class="status">
          <Countdown clock={view.clock} paused={view.pause !== null} />
          <p>{instruction}</p>
          <p data-testid="done">
            {fill(MESSAGES[view.language].doneCount, {
              done: String(game.done.length),
              total: String(game.participants.length),
            })}
          </p>
          <ul class="done">
            {view.players
              .filter((player) => game.done.includes(player.id))
              .map((player) => (
                <li key={player.id}>
                  <Cushion seat={player.seat} mood="done" class="small-cushion" />
                  {player.name} ✓
                </li>
              ))}
          </ul>
        </div>
      )}
      {game.drawing !== null && (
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
      )}
      {complete && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </>
  );
}
