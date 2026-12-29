/** A witness's or anyone else's phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Countdown,
  HowToList,
  newCommandId,
  SayLines,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import type { Command, PlayerGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

export function Turn({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const { question } = game;
  if (!question) return <p>{text.eyes}</p>;
  const act = (kind: Command['kind'], answer: string) =>
    send({ type: 'game', id: newCommandId(), command: { kind, answer, turn: game.turn } });
  const nameOf = (id: string | null) => game.answers.find((answer) => answer.id === id)?.name ?? '';
  const closed = !online || view.pause !== null;
  const claiming = game.stage === 'testify' && game.witness;
  const picking = game.stage === 'answer' && !game.witness && game.pick === null;
  const claim = game.claim !== null && game.stage !== 'testify' && !game.witness && (
    <p>{fill(text.claims, { name: game.witnessName, x: nameOf(game.claim) })}</p>
  );

  return (
    <>
      <p lang={game.language} data-testid="prompt">
        {fill(TEXTS[game.language][`ask_${question.ask}`], { x: question.about })}
      </p>
      {game.stage !== 'reveal' && <Countdown clock={view.clock} paused={view.pause !== null} />}
      {game.truth !== null && (
        <p data-testid="truth">
          <strong>
            {fill(game.stage === 'reveal' ? text.itWas : text.truthIs, { x: nameOf(game.truth) })}
          </strong>
        </p>
      )}
      {claiming && <p>{text.testify}</p>}
      {game.stage === 'testify' && !game.witness && (
        <p>{fill(text.testifying, { name: game.witnessName })}</p>
      )}
      {claim}
      {picking && <p>{text.yourPick}</p>}
      {game.stage === 'answer' && game.pick !== null && <p>{text.picked}</p>}
      {(claiming || (game.stage === 'answer' && !game.witness)) && (
        <ul class="choices">
          {game.answers.map((answer) => (
            <li key={answer.id}>
              <button
                type="button"
                lang={game.language}
                disabled={closed || !(claiming || picking)}
                aria-pressed={game.pick === answer.id}
                onClick={() => act(claiming ? 'claim' : 'pick', answer.id)}
              >
                {answer.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <SayLines lines={game.lines} language={language} lang={game.language} />
    </>
  );
}
