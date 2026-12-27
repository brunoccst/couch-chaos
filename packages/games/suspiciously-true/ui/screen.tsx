/** One question on the shared screen. */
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
              names: playerNames(view, game.funniest.players),
              laughs: String(game.funniest.laughs),
            })}
          </p>
        )}
      </>
    );
  }

  const prompt = game.text !== null && (
    <h2 class="prompt" lang={game.language} data-testid="prompt">
      {game.text}
    </h2>
  );
  const answers = game.cards.length > 0 && (
    <AnswerCards view={view} cards={game.cards} lang={game.language} texts={text} />
  );
  const choosing = game.stage === 'choose';

  return (
    <Play
      label={
        <>
          {fill(text.questionOf, {
            question: String(game.question),
            questions: String(game.questions),
          })}
          {' · '}
          {fill(text.worth, { truth: String(game.points.truth), fool: String(game.points.fool) })}
        </>
      }
      heading={answers ? prompt : undefined}
      wide={Boolean(answers)}
      left={
        (acting || choosing) && (
          <>
            <Countdown clock={view.clock} paused={view.pause !== null} />
            {acting && (
              <p class="instruction">
                {game.stage === 'lie'
                  ? `${text.lieNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
                  : text.findNow}
              </p>
            )}
          </>
        )
      }
      right={
        acting && (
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
      {choosing && (
        <>
          <h2 data-testid="choosing">
            {game.chooser
              ? fill(text.choosing, { name: playerNames(view, [game.chooser]) })
              : text.someoneChooses}
          </h2>
          <ul class="done">
            {game.topics.map((topic) => (
              <li key={topic}>{text.topics[topic]}</li>
            ))}
          </ul>
        </>
      )}
      {answers || prompt}
      {game.source !== null && (
        <p data-testid="source">{fill(text.source, { source: game.source })}</p>
      )}
      {complete && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </Play>
  );
}
