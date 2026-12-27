import { MIN_PLAYERS, type Language } from '@couch-chaos/core';
import { MAX_ANSWER_LENGTH } from '@couch-chaos/bad-answers';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, PlayerGame, PlayerView } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';
import { Countdown } from './clock.tsx';
import { newCommandId } from './connection.ts';
import { Art, Cushion } from './shared/art/art.tsx';
import { introSvg } from './games/bad-answers/art/intro.ts';
import { HowToPlay, introText } from './screen-game.tsx';
import { load, save } from './storage.ts';

type Send = (message: ClientMessage) => void;

/** How long typing must rest before the host is told, in case time runs out. */
const DRAFT_DELAY_MS = 300;

interface Props {
  view: PlayerView;
  language: Language;
  text: Messages;
  online: boolean;
  send: Send;
}

function AnswerForm({ game, text, online, send }: Props & { game: PlayerGame }) {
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
          setAnswer(value);
          save('draft', `${key}\n${value.replace(/\n/g, ' ')}`);
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => command('draft', value), DRAFT_DELAY_MS);
        }}
      />
      <small>
        {answer.length}/{MAX_ANSWER_LENGTH}
      </small>
      <button type="submit" disabled={!online}>
        {text.send}
      </button>
    </form>
  );
}

function Round(props: Props & { game: PlayerGame }) {
  const { game, view, language, text, online, send } = props;
  if (game.waiting) {
    return (
      <>
        <p>{text.nextRound}</p>
        <HowToPlay text={text} />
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
          <p>{text.lookAtScreen}</p>
          {game.result && <p>{fill(text.youGot, { points: String(game.result.points) })}</p>}
        </>
      );
  }
}

/** Everything a seated phone shows. */
export function Seated(props: Props) {
  const { view, text, online, send } = props;

  if (view.phase === 'lobby') {
    return (
      <section>
        <h2>{text.youAreIn}</h2>
        <Cushion seat={view.seat} class="mine" />
        <p class="name">{view.name}</p>
        <p>{text.lookAtScreen}</p>
      </section>
    );
  }

  return (
    <section>
      <Cushion
        seat={view.seat}
        mood={view.pause ? 'asleep' : view.rank === 1 ? 'cheer' : 'idle'}
        class="mine"
      />
      <p class="name">{view.name}</p>
      {view.pause && (
        <p class="banner" role="status">
          {view.pause === 'host' ? text.paused : fill(text.tooFew, { min: String(MIN_PLAYERS) })}
        </p>
      )}
      {view.intro && (
        <>
          <Art class="intro-art" svg={introSvg(view.intro.stepId)} />
          <p data-testid="intro-step">{introText(text, view.intro.stepId)}</p>
          <button
            type="button"
            disabled={!online || view.intro.ready.includes(view.playerId)}
            onClick={() => send({ type: 'ready', id: newCommandId() })}
          >
            {text.gotIt}
          </button>
        </>
      )}
      {view.game && <Round {...props} game={view.game} />}
      {view.phase === 'final' && <h2>{fill(text.yourPlace, { rank: String(view.rank) })}</h2>}
      {view.phase !== 'intro' && (
        <p data-testid="score">{fill(text.yourScore, { score: String(view.score) })}</p>
      )}
    </section>
  );
}
