/** One question on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Countdown,
  Cushion,
  LANGUAGE_NAMES,
  playerNames,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame, Verdict } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';

function Unmasked({ view, result, text }: ScreenProps & { result: Verdict; text: GameTexts }) {
  const name = (id: string) => playerNames(view, [id]);
  return (
    <p class="result">
      <span>
        <strong>
          {result.author === null
            ? text.gameWrote
            : fill(text.wrote, { name: name(result.author) })}
        </strong>
        {result.framed !== null && ` ${fill(text.framed, { name: name(result.framed) })}`}{' '}
        {result.correct.length > 0
          ? fill(text.foundBy, { names: playerNames(view, result.correct) })
          : text.nobodyFound}
        {result.blamed.length > 0 &&
          ` ${fill(text.blamed, { names: playerNames(view, result.blamed) })}`}
      </span>
    </p>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const complete = game.stage === 'reveal' && game.reveal.step >= game.reveal.totalSteps;
  return (
    <>
      <p>
        {fill(text.questionOf, {
          question: String(game.question),
          questions: String(game.questions),
        })}
      </p>
      <h2 class="prompt" lang={game.language} data-testid="prompt">
        {game.text}
      </h2>
      {game.stage !== 'reveal' && (
        <div class="status">
          <Countdown clock={view.clock} paused={view.pause !== null} />
          <p>
            {game.stage === 'write'
              ? `${text.writeNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
              : `${text.matchNow}${game.fake ? ` ${text.hasFake}` : ''}`}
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
            <li key={card.id}>
              <p class="answer caps" lang={game.language}>
                {card.text}
              </p>
              {card.result && <Unmasked view={view} result={card.result} text={text} />}
            </li>
          ))}
        </ul>
      )}
      {complete && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </>
  );
}
