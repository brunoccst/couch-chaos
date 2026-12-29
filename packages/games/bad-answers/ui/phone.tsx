/** One round on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Countdown,
  HowToList,
  IdeaPicker,
  load,
  newCommandId,
  save,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { useEffect, useRef, useState } from 'preact/hooks';
import { MAX_ANSWER_LENGTH, type PlayerGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** How long typing must rest before the host is told, in case time runs out. */
const DRAFT_DELAY_MS = 300;

type Props = PhoneProps & { game: PlayerGame; text: GameTexts };

function AnswerForm({ game, language, text, online, send }: Props) {
  const key = `${game.round} ${game.prompt.en}`;
  const [answer, setAnswer] = useState(() => {
    // An unfinished answer survives a reload.
    const [savedKey, savedText] = (load('draft') ?? '\n').split('\n');
    return savedKey === key ? (savedText ?? '') : '';
  });
  const timer = useRef<number>(undefined);

  const command = (kind: 'draft' | 'answer', value: string) =>
    send({ type: 'game', id: newCommandId(), command: { kind, round: game.round, text: value } });

  // Also tells the host again after a reconnect, in case the last words were lost.
  useEffect(() => {
    if (online && answer !== '') command('draft', answer);
  }, [online]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const write = (value: string) => {
    setAnswer(value);
    save('draft', `${key}\n${value.replace(/\n/g, ' ')}`);
    window.clearTimeout(timer.current);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        window.clearTimeout(timer.current);
        command('answer', answer);
      }}
    >
      <label for="answer">{text.yourAnswer}</label>
      <textarea
        id="answer"
        rows={3}
        maxLength={MAX_ANSWER_LENGTH}
        required
        value={answer}
        onInput={(event) => {
          const value = event.currentTarget.value;
          write(value);
          timer.current = window.setTimeout(() => command('draft', value), DRAFT_DELAY_MS);
        }}
      />
      <small>
        {answer.length}/{MAX_ANSWER_LENGTH}
      </small>
      <IdeaPicker
        ideas={game.ideas.map((idea) => idea[language])}
        language={language}
        onSelect={(idea) => {
          write(idea);
          command('draft', idea);
        }}
      />
      <button type="submit" disabled={!online}>
        {text.send}
      </button>
    </form>
  );
}

export function Round(shared: PhoneProps) {
  const { view, language, online, send } = shared;
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  const props: Props = { ...shared, game, text };
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const prompt = <h2 data-testid="prompt">{game.prompt[language]}</h2>;

  switch (game.stage) {
    case 'prompt':
      return prompt;
    case 'answer':
      return (
        <>
          {prompt}
          {clock}
          {game.answer === null ? (
            // A new round gets a new, empty form.
            <AnswerForm key={game.round} {...props} />
          ) : (
            <>
              <p>{text.sent}</p>
              <p class="answer">{game.answer}</p>
              <p>{text.waitingForOthers}</p>
            </>
          )}
        </>
      );
    case 'vote':
      return (
        <>
          {prompt}
          {clock}
          <p>{game.vote === null ? text.pickFavourite : text.voted}</p>
          <ul class="choices">
            {game.choices.map((choice) => (
              <li key={choice.id}>
                <button
                  type="button"
                  disabled={choice.own || game.vote !== null || !online || view.pause !== null}
                  aria-pressed={game.vote === choice.id}
                  onClick={() =>
                    send({
                      type: 'game',
                      id: newCommandId(),
                      command: { kind: 'vote', round: game.round, answerId: choice.id },
                    })
                  }
                >
                  {choice.text}
                  {choice.own && <small> ({text.yours})</small>}
                </button>
              </li>
            ))}
          </ul>
        </>
      );
    case 'results':
      return (
        <>
          <p>{MESSAGES[language].lookAtScreen}</p>
          {game.result && <p>{fill(text.youGot, { points: String(game.result.points) })}</p>}
        </>
      );
  }
}
