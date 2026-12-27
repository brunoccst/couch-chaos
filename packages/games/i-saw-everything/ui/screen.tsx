/** The parade and the questions about it, on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Art,
  cardsClass,
  Countdown,
  playerNames,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { walkerSvg } from './art/walkers.ts';
import { Parade } from './parade.tsx';

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const heading = (
    <p>{fill(text.paradeOf, { round: String(game.round), rounds: String(game.rounds) })}</p>
  );

  if (game.stage === 'ready') {
    return (
      <>
        {heading}
        <h2 class="prompt">{text.eyes}</h2>
        {clock}
      </>
    );
  }
  if (game.stage === 'parade') {
    return <Parade parade={game.parade} clock={view.clock} paused={view.pause !== null} />;
  }

  const witness = game.witness === null ? '' : playerNames(view, [game.witness]);
  const nameOf = (id: string | null) => game.answers.find((answer) => answer.id === id)?.name ?? '';
  const { question, result } = game;
  const right = result
    ? Object.keys(result.picks).filter((id) => result.picks[id] === result.truth)
    : [];
  return (
    <>
      {heading}
      <p>
        {fill(text.questionOf, {
          number: String(game.number),
          questions: String(game.questions),
        })}
      </p>
      {question && (
        <h2 class="prompt" lang={game.language} data-testid="prompt">
          {fill(TEXTS[game.language][`ask_${question.ask}`], { x: question.about })}
        </h2>
      )}
      {!result && clock}
      {game.stage === 'testify' && <p>{fill(text.testifying, { name: witness })}</p>}
      {game.stage !== 'testify' && witness !== '' && (
        <h2 data-testid="claim">
          {game.claim === null
            ? fill(text.silent, { name: witness })
            : fill(text.claims, { name: witness, x: nameOf(game.claim) })}
        </h2>
      )}
      <ul class={cardsClass(game.answers.length)} data-testid="cards">
        {game.answers.map((answer) => (
          <li key={answer.id} class={result?.truth === answer.id ? 'winner' : ''}>
            <p class="answer" lang={game.language}>
              {answer.name}
            </p>
          </li>
        ))}
      </ul>
      {game.stage === 'answer' && (
        <>
          <p>{text.pickNow}</p>
          <p data-testid="done">
            {fill(MESSAGES[view.language].doneCount, {
              done: String(game.done.length),
              total: String(game.participants.length - (game.witness === null ? 0 : 1)),
            })}
          </p>
        </>
      )}
      {result && (
        <>
          <div style={{ width: '10em', margin: '0 auto' }}>
            <Art
              class="intro-art"
              svg={walkerSvg(result.walker.figure, result.walker.hat, result.walker.object)}
            />
          </div>
          <p data-testid="right">
            {right.length > 0
              ? fill(text.rightOnes, { names: playerNames(view, right) })
              : text.nobody}
          </p>
          {witness !== '' && (
            <p>{fill(text.witnessGets, { name: witness, points: String(result.witnessPoints) })}</p>
          )}
        </>
      )}
    </>
  );
}
