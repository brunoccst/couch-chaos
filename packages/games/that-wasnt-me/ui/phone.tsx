/** One question on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerForm,
  Countdown,
  HowToList,
  LANGUAGE_NAMES,
  newCommandId,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { GAME, MAX_ANSWER_LENGTH, type PlayerGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

export function Round({ view, language, online, send }: PhoneProps) {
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
  const closed = !online || view.pause !== null;
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const question = (
    <h2 lang={game.language} data-testid="prompt">
      {game.text}
    </h2>
  );
  const command = (body: object) =>
    send({ type: 'game', id: newCommandId(), command: { ...body, question: game.question } });

  switch (game.stage) {
    case 'write':
      return (
        <>
          {question}
          {clock}
          {game.answer === null ? (
            <>
              {game.frame && (
                <>
                  <p data-testid="frame">{fill(text.soundLike, { name: game.frame.name })}</p>
                  {game.frame.character !== null && (
                    <p data-testid="character">{text.botCharacters[game.frame.character]}</p>
                  )}
                </>
              )}
              <AnswerForm
                key={game.question}
                draftKey={`${game.question} ${game.text}`}
                label={text.yourAnswer}
                hint={fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}
                alert={null}
                send={text.send}
                maxLength={MAX_ANSWER_LENGTH}
                ideas={{ list: game.ideas, language }}
                lang={game.language}
                online={online}
                onDraft={(value) => command({ kind: 'draft', text: value })}
                onSubmit={(value) => command({ kind: 'answer', text: value })}
              />
            </>
          ) : (
            <>
              <p>{text.sent}</p>
              <p class="answer caps" lang={game.language}>
                {game.answer}
              </p>
              <p>{text.waitingForOthers}</p>
            </>
          )}
        </>
      );
    case 'match': {
      const cards = game.cards.filter((card) => !card.own);
      return (
        <>
          {question}
          {clock}
          <ul class="choices">
            {cards.map((card) => (
              <li key={card.id}>
                <label>
                  <span class="caps" lang={game.language}>
                    {card.text}
                  </span>
                  <select
                    aria-label={`${text.whoWrote} ${card.text}`}
                    disabled={closed || game.locked}
                    value={game.matches[card.id] ?? ''}
                    onChange={(event) =>
                      command({ kind: 'match', answerId: card.id, who: event.currentTarget.value })
                    }
                  >
                    <option value="" disabled>
                      {text.choose}
                    </option>
                    {game.others.map((player) => (
                      <option key={player.id} value={player.id}>
                        {player.name}
                      </option>
                    ))}
                    {game.fake && <option value={GAME}>{text.theGame}</option>}
                  </select>
                </label>
              </li>
            ))}
          </ul>
          {game.locked ? (
            <p>{text.locked}</p>
          ) : (
            <button
              type="button"
              disabled={closed || cards.some((card) => game.matches[card.id] === undefined)}
              onClick={() => command({ kind: 'done' })}
            >
              {text.done}
            </button>
          )}
        </>
      );
    }
    case 'reveal':
      return (
        <>
          <p>{MESSAGES[language].lookAtScreen}</p>
          {game.points !== null && <p>{fill(text.youGot, { points: String(game.points) })}</p>}
        </>
      );
  }
}
