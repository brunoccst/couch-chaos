/** The parade and the questions about it, on the shared screen. */
import { fill } from '@couch-chaos/i18n';
import {
  Art,
  cardsClass,
  Countdown,
  DoneCount,
  DoneList,
  Play,
  playerNames,
  Sticker,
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
  const parade = fill(text.paradeOf, { round: String(game.round), rounds: String(game.rounds) });

  if (game.stage === 'ready') {
    return (
      <Play label={parade} left={clock}>
        <h2 class="prompt">{text.eyes}</h2>
      </Play>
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
  const asked = fill(text.questionOf, {
    number: String(game.number),
    questions: String(game.questions),
  });
  return (
    <Play
      label={`${parade} · ${asked}`}
      heading={
        question && (
          <h2 class="prompt" lang={game.language} data-testid="prompt">
            {fill(TEXTS[game.language][`ask_${question.ask}`], { x: question.about })}
          </h2>
        )
      }
      wide={game.stage === 'testify'}
      left={
        result ? (
          <>
            <Sticker class="side" number={right.length} word={text.rightWord} />
            <p class="instruction" data-testid="right">
              {right.length > 0
                ? fill(text.rightOnes, { names: playerNames(view, right) })
                : text.nobody}
            </p>
          </>
        ) : (
          <>
            {clock}
            <p class="instruction">
              {game.stage === 'testify' ? fill(text.testifying, { name: witness }) : text.pickNow}
            </p>
            {game.stage === 'answer' && (
              <DoneCount
                view={view}
                done={game.done.length}
                total={game.participants.length - (game.witness === null ? 0 : 1)}
              />
            )}
          </>
        )
      }
      right={
        result
          ? witness !== '' && (
              <>
                <Sticker class="side" number={`+${result.witnessPoints}`} word={text.pointsWord} />
                <p class="instruction">
                  {fill(text.witnessGets, { name: witness, points: String(result.witnessPoints) })}
                </p>
              </>
            )
          : game.stage === 'answer' && <DoneList view={view} done={game.done} />
      }
    >
      {game.stage !== 'testify' && witness !== '' && (
        <h2 data-testid="claim">
          {game.claim === null
            ? fill(text.silent, { name: witness })
            : fill(text.claims, { name: witness, x: nameOf(game.claim) })}
        </h2>
      )}
      {result ? (
        // The one they asked about steps out, large, over the right answer.
        <ul class={cardsClass(1)} data-testid="cards">
          <li class="winner">
            <Art
              class="walker"
              svg={walkerSvg(result.walker.figure, result.walker.hat, result.walker.object)}
            />
            <p class="answer" lang={game.language}>
              {nameOf(result.truth)}
            </p>
          </li>
        </ul>
      ) : (
        <ul class={cardsClass(game.answers.length)} data-testid="cards">
          {game.answers.map((answer) => (
            <li key={answer.id}>
              <p class="answer" lang={game.language}>
                {answer.name}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Play>
  );
}
