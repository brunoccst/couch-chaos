/** One question on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import type { ScreenView } from '@couch-chaos/protocol';
import {
  Countdown,
  Cushion,
  LANGUAGE_NAMES,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame, ShownCard } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';

function names(view: ScreenView, ids: readonly string[]): string {
  return ids
    .flatMap((id) => view.players.find((player) => player.id === id)?.name ?? [])
    .join(', ');
}

function Result({
  view,
  text,
  result,
}: {
  view: ScreenView;
  text: GameTexts;
  result: NonNullable<ShownCard['result']>;
}) {
  const pickers = names(view, result.pickedBy);
  if (result.kind === 'truth') {
    return (
      <p class="result">
        <strong>{text.truth}</strong>{' '}
        {pickers ? fill(text.foundBy, { names: pickers }) : text.nobodyFound}
      </p>
    );
  }
  return (
    <p class="result">
      {result.kind === 'decoy'
        ? text.madeByGame
        : fill(text.lieBy, { names: names(view, result.authors) })}{' '}
      {pickers ? fill(text.fooled, { names: pickers }) : text.fooledNobody}
    </p>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const complete = game.stage === 'reveal' && game.reveal.step >= game.reveal.totalSteps;
  const acting = game.stage === 'lie' || game.stage === 'guess';

  if (game.stage === 'laughs') {
    return (
      <>
        <h2>{text.funniest}</h2>
        {game.funniest && (
          <p class="prompt" data-testid="funniest">
            {fill(text.laughs, {
              names: names(view, game.funniest.players),
              laughs: String(game.funniest.laughs),
            })}
          </p>
        )}
      </>
    );
  }

  return (
    <>
      <p>
        {fill(text.questionOf, {
          question: String(game.question),
          questions: String(game.questions),
        })}
        {' · '}
        {fill(text.worth, { truth: String(game.points.truth), fool: String(game.points.fool) })}
      </p>
      {game.stage === 'choose' && (
        <>
          <h2 data-testid="choosing">
            {game.chooser
              ? fill(text.choosing, { name: names(view, [game.chooser]) })
              : text.someoneChooses}
          </h2>
          <ul class="done">
            {game.topics.map((topic) => (
              <li key={topic}>{text.topics[topic]}</li>
            ))}
          </ul>
          <Countdown clock={view.clock} paused={view.pause !== null} />
        </>
      )}
      {game.text !== null && (
        <h2 class="prompt" lang={game.language} data-testid="prompt">
          {game.text}
        </h2>
      )}
      {acting && (
        <div class="status">
          <Countdown clock={view.clock} paused={view.pause !== null} />
          <p>
            {game.stage === 'lie'
              ? `${text.lieNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
              : text.findNow}
          </p>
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
      {game.cards.length > 0 && (
        <ul class={game.cards.length > 8 ? 'cards many' : 'cards'} data-testid="cards">
          {game.cards.map((card) => (
            <li key={card.id} class={card.result?.kind === 'truth' ? 'winner' : ''}>
              <p class="answer caps" lang={game.language}>
                {card.text}
              </p>
              {card.result && <Result view={view} text={text} result={card.result} />}
            </li>
          ))}
        </ul>
      )}
      {game.source !== null && (
        <p data-testid="source">{fill(text.source, { source: game.source })}</p>
      )}
      {complete && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </>
  );
}
