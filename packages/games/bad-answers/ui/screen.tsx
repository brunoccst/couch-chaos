/** One round on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import type { ScreenView } from '@couch-chaos/protocol';
import {
  Art,
  Countdown,
  CountUp,
  Cushion,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { ballotBoxSvg } from './art/stage.ts';

/** "+{points}" with the number counting up. */
function Points({ template, value }: { template: string; value: number }) {
  const [before, after] = template.split('{points}');
  return (
    <>
      {before}
      <CountUp value={value} />
      {after}
    </>
  );
}

function Cards({ view, game }: { view: ScreenView; game: ScreenGame }) {
  const text = TEXTS[view.language];
  const seatOf = (id: string) => view.players.find((player) => player.id === id)?.seat;
  if (game.cards.length === 0) return <p>{text.noAnswers}</p>;
  return (
    <ul class="cards" data-testid="cards">
      {game.cards.map((card) => (
        <li key={card.id} class={card.result?.winner ? 'winner' : ''}>
          <p class="answer">{card.text}</p>
          {card.result && (
            <p class="result">
              {seatOf(card.result.playerId) !== undefined && (
                <Cushion
                  seat={seatOf(card.result.playerId)!}
                  mood={card.result.winner ? 'cheer' : card.result.votes === 0 ? 'sad' : 'idle'}
                  class="tiny"
                />
              )}
              <span class="name">{card.result.author}</span>
              {' · '}
              {fill(text.votes, { votes: String(card.result.votes) })}
              {card.result.votes > 0 && (
                <strong>
                  {' '}
                  <Points template={text.points} value={card.result.votes * 100} />
                </strong>
              )}
              {card.result.winner && <strong> · {text.winner}</strong>}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const complete = game.reveal.step >= game.reveal.totalSteps;
  const acting = game.stage === 'answer' || game.stage === 'vote';
  return (
    <>
      <p>{fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}</p>
      <h2 class="prompt" data-testid="prompt">
        {game.prompt[view.language]}
      </h2>
      {acting && (
        <div class="status">
          <Countdown clock={view.clock} paused={view.pause !== null} />
          <p>{game.stage === 'answer' ? text.answerNow : text.voteNow}</p>
          <p data-testid="done">
            {fill(MESSAGES[view.language].doneCount, {
              done: String(game.done.length),
              total: String(game.participants.length),
            })}
          </p>
          {game.stage === 'vote' && <Art class="ballot" svg={ballotBoxSvg()} />}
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
      {(game.stage === 'vote' || game.stage === 'results') && <Cards view={view} game={game} />}
      {game.stage === 'results' && complete && <Standings view={view} />}
    </>
  );
}
