/** One question on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerForm,
  ChoiceList,
  Countdown,
  HowToList,
  LANGUAGE_NAMES,
  newCommandId,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { MAX_ANSWER_LENGTH, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** A command without the question number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'question'>
    : never
  : never;

type Props = PhoneProps & { game: PlayerGame; text: GameTexts; act(action: Action): void };

function Choices({ game, text, online, view, act }: Props) {
  return (
    <ChoiceList
      choices={game.choices}
      lang={game.language}
      picking={game.stage === 'guess' && game.pick === null}
      closed={!online || view.pause !== null}
      pick={game.pick}
      laugh={game.laugh}
      yours={text.yours}
      laughLabel={text.laugh}
      onPick={(cardId) => act({ kind: 'pick', cardId })}
      onLaugh={(cardId) => act({ kind: 'laugh', cardId })}
    />
  );
}

export function Question(shared: PhoneProps) {
  const { view, language, send } = shared;
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  const act = (action: Action) =>
    send({ type: 'game', id: newCommandId(), command: { ...action, question: game.question } });
  const props: Props = { ...shared, game, text, act };
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const fact = game.text !== null && (
    <h2 lang={game.language} data-testid="prompt">
      {game.text}
    </h2>
  );

  switch (game.stage) {
    case 'choose':
      if (!game.chooses) return <p>{text.someoneChooses}</p>;
      return (
        <>
          <p>{text.pickTopic}</p>
          {clock}
          <ul class="choices">
            {game.topics.map((topic) => (
              <li key={topic}>
                <button
                  type="button"
                  disabled={!shared.online || view.pause !== null}
                  onClick={() => act({ kind: 'topic', topic })}
                >
                  {text.topics[topic]}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    case 'lie':
      return (
        <>
          {fact}
          {clock}
          {game.answer === null ? (
            // A new question gets a new, empty form.
            <AnswerForm
              key={game.question}
              draftKey={`${game.question} ${game.text}`}
              label={text.yourLie}
              hint={fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}
              alert={game.refused ? text.tryAnother : null}
              send={text.send}
              maxLength={MAX_ANSWER_LENGTH}
              lang={game.language}
              online={shared.online}
              ideas={{ list: game.ideas, language }}
              onDraft={(value) => act({ kind: 'draft', text: value })}
              onSubmit={(value) => act({ kind: 'lie', text: value })}
            />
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
    case 'guess':
      return (
        <>
          {fact}
          {clock}
          <p>{game.pick === null ? text.findTruth : text.picked}</p>
          <Choices {...props} />
        </>
      );
    case 'reveal':
      return (
        <>
          <p>{MESSAGES[language].lookAtScreen}</p>
          {game.points !== null && <p>{fill(text.youGot, { points: String(game.points) })}</p>}
          <Choices {...props} />
        </>
      );
    case 'laughs':
      return <p>{MESSAGES[language].lookAtScreen}</p>;
  }
}
