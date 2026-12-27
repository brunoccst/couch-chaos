import { MIN_PLAYERS } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenGame, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useState } from 'preact/hooks';
import { Countdown } from './clock.tsx';
import { newCommandId } from './connection.ts';
import { Confetti, CountUp } from './motion/motion.tsx';
import { introSvg } from './games/bad-answers/art/intro.ts';
import { ballotBoxSvg } from './games/bad-answers/art/stage.ts';
import { Art, Cushion } from './shared/art/art.tsx';

type Send = (message: ClientMessage) => void;

const CONFIRM_MS = 4000;

/** Asks for a second press, so that one stray click or button cannot end anything. */
export function ConfirmButton(props: { label: string; confirm: string; action: () => void }) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = window.setTimeout(() => setAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      onClick={() => {
        if (asking) props.action();
        setAsking(!asking);
      }}
    >
      {asking ? props.confirm : props.label}
    </button>
  );
}

const INTRO_TEXT = {
  write: 'introWrite',
  anonymous: 'introAnonymous',
  vote: 'introVote',
  score: 'introScore',
} as const;

export function introText(text: Messages, stepId: string): string {
  return text[INTRO_TEXT[stepId as keyof typeof INTRO_TEXT]];
}

export function HowToPlay({ text }: { text: Messages }) {
  return (
    <ol class="how-to">
      {Object.values(INTRO_TEXT).map((key) => (
        <li key={key}>{text[key]}</li>
      ))}
    </ol>
  );
}

/** Tells a second screen how to get the controls. */
export function ViewOnly({ view, text }: { view: ScreenView; text: Messages }) {
  if (view.canControl || view.screenCode === null) return null;
  return <p class="small view-only">{fill(text.viewOnly, { code: view.screenCode })}</p>;
}

/** On the host device: gives or takes the controls of other shared screens. */
export function OtherScreens({
  view,
  text,
  send,
}: {
  view: ScreenView;
  text: Messages;
  send: Send;
}) {
  if (view.otherScreens.length === 0) return null;
  return (
    <ul class="manage screens">
      {view.otherScreens.map(({ code, allowed }) => (
        <li key={code}>
          {fill(text.otherScreen, { code })}{' '}
          <button
            type="button"
            onClick={() =>
              send({ type: 'allow-screen', id: newCommandId(), code, allowed: !allowed })
            }
          >
            {allowed ? text.stopControl : text.allowControl}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Lets the host remove a player, also in the middle of a game. */
export function ManagePlayers({
  view,
  text,
  send,
}: {
  view: ScreenView;
  text: Messages;
  send: Send;
}) {
  if (view.players.length === 0) return null;
  return (
    <details>
      <summary>{text.managePlayers}</summary>
      <ul class="manage">
        {view.players.map((player) => (
          <li key={player.id}>
            <Cushion seat={player.seat} class="tiny" />
            <span class="name">{player.name}</span>{' '}
            <ConfirmButton
              label={text.remove}
              confirm={text.confirmRemove}
              action={() =>
                send({ type: 'remove-player', id: newCommandId(), playerId: player.id })
              }
            />
          </li>
        ))}
      </ul>
    </details>
  );
}

function Standings({ view, ranking = false }: { view: ScreenView; ranking?: boolean }) {
  return (
    <ol class={ranking ? 'standings ranking' : 'standings'} data-testid="standings">
      {view.standings.map((standing) => (
        <li key={standing.id} value={standing.rank}>
          <Cushion
            seat={standing.seat}
            mood={standing.rank === 1 ? 'cheer' : 'idle'}
            class="tiny"
          />{' '}
          <span class="name">{standing.name}</span>{' '}
          <strong>
            <CountUp value={standing.score} />
          </strong>
        </li>
      ))}
    </ol>
  );
}

/** "+{points}" with the number counting up. */
function Points({ template, value }: { template: string; value: number }) {
  const [before, after] = template.split('{points}');
  return (
    <>
      {before}
      <CountUp value={value} />
      {after}
    </>
  );
}

function Cards({ view, game, text }: { view: ScreenView; game: ScreenGame; text: Messages }) {
  const seatOf = (id: string) => view.players.find((player) => player.id === id)?.seat;
  if (game.cards.length === 0) return <p>{text.noAnswers}</p>;
  return (
    <ul class="cards" data-testid="cards">
      {game.cards.map((card) => (
        <li key={card.id} class={card.result?.winner ? 'winner' : ''}>
          <p class="answer">{card.text}</p>
          {card.result && (
            <p class="result">
              {seatOf(card.result.playerId) !== undefined && (
                <Cushion
                  seat={seatOf(card.result.playerId)!}
                  mood={card.result.winner ? 'cheer' : card.result.votes === 0 ? 'sad' : 'idle'}
                  class="tiny"
                />
              )}
              <span class="name">{card.result.author}</span>
              {' · '}
              {fill(text.votes, { votes: String(card.result.votes) })}
              {card.result.votes > 0 && (
                <strong>
                  {' '}
                  <Points template={text.points} value={card.result.votes * 100} />
                </strong>
              )}
              {card.result.winner && <strong> · {text.winner}</strong>}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function Stage({ view, game, text }: { view: ScreenView; game: ScreenGame; text: Messages }) {
  const complete = game.reveal.step >= game.reveal.totalSteps;
  const acting = game.stage === 'answer' || game.stage === 'vote';
  return (
    <>
      <p>{fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}</p>
      <h2 class="prompt" data-testid="prompt">
        {game.prompt[view.language]}
      </h2>
      {acting && (
        <div class="status">
          <Countdown clock={view.clock} paused={view.pause !== null} />
          <p>{game.stage === 'answer' ? text.answerNow : text.voteNow}</p>
          <p data-testid="done">
            {fill(text.doneCount, {
              done: String(game.done.length),
              total: String(game.participants.length),
            })}
          </p>
          {game.stage === 'vote' && <Art class="ballot" svg={ballotBoxSvg()} />}
          <ul class="done">
            {view.players
              .filter((player) => game.done.includes(player.id))
              .map((player) => (
                <li key={player.id}>
                  <Cushion seat={player.seat} mood="done" class="small-cushion" />
                  {player.name} ✓
                </li>
              ))}
          </ul>
        </div>
      )}
      {(game.stage === 'vote' || game.stage === 'results') && (
        <Cards view={view} game={game} text={text} />
      )}
      {game.stage === 'results' && complete && <Standings view={view} />}
    </>
  );
}

/** Everything the shared screen shows after the lobby. */
export function Game({ view, text, send }: { view: ScreenView; text: Messages; send: Send }) {
  const control = (type: 'pause' | 'resume' | 'to-lobby' | 'play-again') => () =>
    send({ type, id: newCommandId() });

  if (view.phase === 'final') {
    return (
      <>
        <h2>{text.finalScores}</h2>
        <Standings view={view} ranking />
        <Confetti />
        {view.canControl && (
          <p class="controls">
            <button type="button" disabled={!view.canStart} onClick={control('play-again')}>
              {text.playAgain}
            </button>
            <button type="button" onClick={control('to-lobby')}>
              {text.backToLobby}
            </button>
          </p>
        )}
      </>
    );
  }

  return (
    <>
      {view.pause && (
        <p class="banner" role="status">
          <Cushion seat={0} mood="asleep" class="small-cushion" />
          {view.pause === 'host' ? text.paused : fill(text.tooFew, { min: String(MIN_PLAYERS) })}
        </p>
      )}
      {view.intro && (
        // A new key turns the page for each step.
        <div class="intro-page" key={view.intro.stepId}>
          <h2>{text.howToPlay}</h2>
          <Art class="intro-art" svg={introSvg(view.intro.stepId)} />
          <p class="prompt" data-testid="intro-step">
            {introText(text, view.intro.stepId)}
          </p>
          <p>
            {view.intro.step + 1} / {view.intro.totalSteps}
          </p>
          <p data-testid="done">
            {fill(text.doneCount, {
              done: String(view.intro.ready.length),
              total: String(view.players.filter((player) => player.connected).length),
            })}
          </p>
        </div>
      )}
      {view.game && <Stage view={view} game={view.game} text={text} />}

      <div class="toolbar">
        {view.canControl && (
          <>
            <p class="controls">
              <button
                type="button"
                disabled={view.pause !== null}
                onClick={() => send({ type: 'skip', id: newCommandId(), turn: view.turn })}
              >
                {text.skip}
              </button>
              {view.pause === 'host' ? (
                <button type="button" onClick={control('resume')}>
                  {text.resume}
                </button>
              ) : (
                <button type="button" onClick={control('pause')}>
                  {text.pauseGame}
                </button>
              )}
              <ConfirmButton
                label={text.endGame}
                confirm={text.confirmEndGame}
                action={control('to-lobby')}
              />
            </p>
            {view.pause && <HowToPlay text={text} />}
            <ManagePlayers view={view} text={text} send={send} />
            <OtherScreens view={view} text={text} send={send} />
          </>
        )}
        {/* Anyone joining mid-game needs the address. */}
        {view.joinUrl && <p class="small">{view.joinUrl}</p>}
      </div>
    </>
  );
}
