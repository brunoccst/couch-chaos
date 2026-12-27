/** One question on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Countdown,
  HowToList,
  LANGUAGE_NAMES,
  load,
  newCommandId,
  save,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MAX_ANSWER_LENGTH, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** How long typing must rest before the host is told, in case time runs out. */
const DRAFT_DELAY_MS = 300;

/** A command without the question number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'question'>
    : never
  : never;

type Props = PhoneProps & { game: PlayerGame; text: GameTexts; act(action: Action): void };

function LieForm({ game, text, online, act }: Props) {
  const key = `${game.question} ${game.text}`;
  const [lie, setLie] = useState(() => {
    // An unfinished answer survives a reload.
    const [savedKey, savedText] = (load('draft') ?? '\n').split('\n');
    return savedKey === key ? (savedText ?? '') : '';
  });
  const timer = useRef<number>(undefined);

  // Also tells the host again after a reconnect, in case the last words were lost.
  useEffect(() => {
    if (online && lie !== '') act({ kind: 'draft', text: lie });
  }, [online]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        window.clearTimeout(timer.current);
        act({ kind: 'lie', text: lie });
      }}
    >
      <label for="lie">{text.yourLie}</label>
      <p class="small">{fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}</p>
      <input
        id="lie"
        lang={game.language}
        autocomplete="off"
        maxLength={MAX_ANSWER_LENGTH}
        required
        value={lie}
        onInput={(event) => {
          const value = event.currentTarget.value;
          setLie(value);
          save('draft', `${key}\n${value}`);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(
            () => act({ kind: 'draft', text: value }),
            DRAFT_DELAY_MS,
          );
        }}
      />
      <small>
        {lie.length}/{MAX_ANSWER_LENGTH}
      </small>
      {game.refused && <p role="alert">{text.tryAnother}</p>}
      <button type="submit" disabled={!online}>
        {text.send}
      </button>
    </form>
  );
}

function Choices({ game, text, online, view, act }: Props) {
  const picking = game.stage === 'guess' && game.pick === null;
  const closed = !online || view.pause !== null;
  return (
    <ul class="choices">
      {game.choices.map((choice) => (
        <li key={choice.id}>
          <button
            type="button"
            class="caps"
            lang={game.language}
            disabled={!picking || choice.own || closed}
            aria-pressed={game.pick === choice.id}
            onClick={() => act({ kind: 'pick', cardId: choice.id })}
          >
            {choice.text}
            {choice.own && <small> ({text.yours})</small>}
          </button>
          {!picking && !choice.own && (
            <button
              type="button"
              aria-label={`${text.laugh} ${choice.text}`}
              aria-pressed={game.laugh === choice.id}
              disabled={game.laugh !== null || closed}
              onClick={() => act({ kind: 'laugh', cardId: choice.id })}
            >
              {text.laugh}
            </button>
          )}
        </li>
      ))}
    </ul>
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
            <LieForm key={game.question} {...props} />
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
