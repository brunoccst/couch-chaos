/** One chapter on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerForm,
  Countdown,
  HowToList,
  LANGUAGE_NAMES,
  newCommandId,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { MAX_LINE_LENGTH, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** A command without the chapter number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'chapter'>
    : never
  : never;

export function Turn({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  const act = (action: Action) =>
    send({ type: 'game', id: newCommandId(), command: { ...action, chapter: game.chapter } });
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
  const ghost = game.ghost && <p>{text.youAreGhost}</p>;
  const lookUp = (
    <>
      {ghost}
      <p>{MESSAGES[language].lookAtScreen}</p>
    </>
  );

  switch (game.stage) {
    case 'haunt':
      if (game.wordChoices.length === 0) return <p>{text.haunting}</p>;
      return (
        <>
          <p>{text.pickWord}</p>
          {clock}
          <ul class="choices">
            {game.wordChoices.map((word) => (
              <li key={word}>
                <button
                  type="button"
                  lang={game.language}
                  disabled={closed}
                  aria-pressed={game.wordPick === word}
                  onClick={() => act({ kind: 'word', word })}
                >
                  {word}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    case 'write':
      return (
        <>
          {ghost}
          <p lang={game.language}>{game.before}</p>
          <h2 lang={game.language} data-testid="prompt">
            {game.chapterStart}
          </h2>
          {game.word !== null && (
            <p data-testid="word">
              {fill(game.ghost ? text.mustUse : text.mustUseYou, { word: game.word })}
            </p>
          )}
          {clock}
          {game.answer === null ? (
            <AnswerForm
              key={game.chapter}
              draftKey={`${game.chapter} ${game.chapterStart}`}
              label={text.yourLine}
              hint={fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}
              alert={game.refused ? text.missingWord : null}
              send={text.send}
              maxLength={MAX_LINE_LENGTH}
              ideas={{ list: game.ideas, language }}
              lang={game.language}
              online={online}
              onDraft={(value) => act({ kind: 'draft', text: value })}
              onSubmit={(value) => act({ kind: 'line', text: value })}
            />
          ) : (
            <>
              <p>{text.sent}</p>
              <p class="answer" lang={game.language}>
                {game.answer}
              </p>
              <p>{text.waitingForOthers}</p>
            </>
          )}
        </>
      );
    case 'vote':
      return (
        <>
          {ghost}
          <p>{game.vote === null ? text.voteNow : text.voted}</p>
          {clock}
          <ul class="choices">
            {game.choices.map((choice) => (
              <li key={choice.id}>
                <button
                  type="button"
                  lang={game.language}
                  disabled={closed || choice.own || game.vote !== null}
                  aria-pressed={game.vote === choice.id}
                  onClick={() => act({ kind: 'vote', lineId: choice.id })}
                >
                  {choice.text}
                  {choice.own && <small> ({text.yours})</small>}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    case 'catch':
      if (game.targets.length === 0) return lookUp;
      return (
        <>
          <p>{text.pickCatch}</p>
          {clock}
          <ul class="choices">
            {game.targets.map((target) => (
              <li key={target.id}>
                <button
                  type="button"
                  disabled={closed}
                  onClick={() => act({ kind: 'catch', playerId: target.id })}
                >
                  {target.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    default:
      return lookUp;
  }
}
