/** One question on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  cardsClass,
  Countdown,
  DoneList,
  LANGUAGE_NAMES,
  Play,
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
    <Play
      wide
      label={fill(text.questionOf, {
        question: String(game.question),
        questions: String(game.questions),
      })}
      heading={
        game.cards.length > 0 && (
          <h2 class="prompt" lang={game.language} data-testid="prompt">
            {game.text}
          </h2>
        )
      }
      left={
        game.stage !== 'reveal' && (
          <>
            <Countdown clock={view.clock} paused={view.pause !== null} />
            <p class="instruction">
              {game.stage === 'write'
                ? `${text.writeNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
                : `${text.matchNow}${game.fake ? ` ${text.hasFake}` : ''}`}
            </p>
          </>
        )
      }
      right={
        game.stage !== 'reveal' && (
          <>
            <p class="tally" data-testid="done">
              {fill(MESSAGES[view.language].doneCount, {
                done: String(game.done.length),
                total: String(game.participants.length),
              })}
            </p>
            <DoneList view={view} done={game.done} />
          </>
        )
      }
    >
      {game.cards.length === 0 ? (
        <h2 class="prompt" lang={game.language} data-testid="prompt">
          {game.text}
        </h2>
      ) : (
        <ul class={cardsClass(game.cards.length)} data-testid="cards">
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
    </Play>
  );
}
