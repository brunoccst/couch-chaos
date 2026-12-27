/** The courtroom on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import { Countdown, Cushion, playerNames, Standings, type ScreenProps } from '@couch-chaos/web/kit';
import type { ScreenGame, Side } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';

const SIDES: readonly Side[] = ['prosecution', 'defence'];

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const name = (id: string) => playerNames(view, [id]);
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const speaking = game.stage === 'prosecution' || game.stage === 'defence' ? game.stage : null;

  return (
    <>
      <p>{fill(text.trialOf, { trial: String(game.trial), trials: String(game.trials) })}</p>
      <h2 class="prompt" lang={game.language} data-testid="prompt">
        {fill(text.theCharge, { charge: game.charge })}
      </h2>
      <ul class="cards" data-testid="desk">
        {SIDES.map((side) => (
          <li key={side} class={game.winner === side ? 'winner' : ''}>
            {view.players
              .filter((player) => player.id === game.lawyers[side])
              .map((player) => (
                <Cushion
                  key={player.id}
                  seat={player.seat}
                  mood={speaking === side ? 'cheer' : 'idle'}
                  class="small-cushion"
                />
              ))}
            <p class="answer">
              {fill(text.lawyer, { side: text[side], name: name(game.lawyers[side]) })}
            </p>
            {game.desk[side].map((object) => (
              <p key={object.id} class="answer" lang={game.language}>
                {object.text}
              </p>
            ))}
            {game.votes && (
              <p class="result">{fill(text.votes, { count: String(game.votes[side]) })}</p>
            )}
          </li>
        ))}
      </ul>
      {game.stage === 'evidence' && (
        <div class="status">
          {clock}
          <p>{text.naming}</p>
          <p data-testid="done">
            {fill(MESSAGES[view.language].doneCount, {
              done: String(game.done.length),
              total: String(game.jurors.length),
            })}
          </p>
        </div>
      )}
      {game.stage === 'prepare' && (
        <>
          <p>{text.preparing}</p>
          {clock}
        </>
      )}
      {speaking && (
        <>
          <h2 data-testid="speaking">
            {fill(text.speaking, { name: name(game.lawyers[speaking]) })}
          </h2>
          {clock}
        </>
      )}
      {game.stage === 'vote' && (
        <>
          <p>{text.voteNow}</p>
          {clock}
          <p data-testid="done">
            {fill(MESSAGES[view.language].doneCount, {
              done: String(game.done.length),
              total: String(game.jurors.length),
            })}
          </p>
        </>
      )}
      {game.votes && (
        <h2 data-testid="verdict">
          {game.winner ? fill(text.wins, { name: name(game.lawyers[game.winner]) }) : text.tie}
        </h2>
      )}
      {game.stage === 'exhibit' && game.winner && (
        <p>{fill(text.picking, { name: name(game.lawyers[game.winner]) })}</p>
      )}
      {game.exhibit && (
        <p data-testid="exhibit">
          {fill(text.exhibit, { object: game.exhibit.text })}{' '}
          {game.exhibit.author
            ? fill(text.thoughtBy, { name: name(game.exhibit.author) })
            : text.fromCourt}
        </p>
      )}
      {(game.stage === 'verdict' || game.stage === 'closed') && <Standings view={view} />}
    </>
  );
}
