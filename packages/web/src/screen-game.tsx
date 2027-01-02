import { DoneCount } from './shared/play.tsx';
import { MIN_PLAYERS } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenView } from '@couch-chaos/protocol';
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { newCommandId } from './connection.ts';
import type { GameUi } from './game-ui.ts';
import { Card } from './lobby/card.tsx';
import { Confetti } from './motion/motion.tsx';
import { Art, Cushion } from './shared/art/art.tsx';
import { Fit } from './shared/fit.tsx';
import { GameSlot } from './shared/game-slot.tsx';
import { HowToList } from './shared/how-to.tsx';
import { RemoteIcon } from './shared/remote-icon.tsx';
import { Standings } from './shared/standings.tsx';

type Send = (message: ClientMessage) => void;

const CONFIRM_MS = 4000;

/** Asks for a second press, so that one stray click or button cannot end anything. */
export function ConfirmButton(props: {
  label: string;
  confirm: string;
  class?: string;
  action: () => void;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const timer = window.setTimeout(() => setAsking(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [asking]);
  return (
    <button
      type="button"
      class={props.class}
      onClick={() => {
        if (asking) props.action();
        setAsking(!asking);
      }}
    >
      {asking ? props.confirm : props.label}
    </button>
  );
}

/** Why the clock stands still. */
export function pauseText(
  view: Pick<ScreenView, 'pause' | 'pausedBy'> & Partial<Pick<ScreenView, 'players'>>,
  text: Messages,
): string {
  if (view.pause !== 'host') {
    // Bots never play on alone.
    const players = view.players ?? [];
    const alone =
      players.some((player) => player.bot) &&
      !players.some((player) => !player.bot && player.connected);
    return alone ? text.needPerson : fill(text.tooFew, { min: String(MIN_PLAYERS) });
  }
  return view.pausedBy ? fill(text.pausedBy, { name: view.pausedBy }) : text.paused;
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
            <Cushion seat={player.seat} bot={player.bot} class="tiny" />
            <span class="name">{player.name}</span>{' '}
            {player.id === view.remote ? (
              <RemoteIcon label={text.hasRemote} />
            ) : player.bot ? null : (
              <button
                type="button"
                disabled={!player.connected}
                onClick={() =>
                  send({ type: 'pass-remote', id: newCommandId(), playerId: player.id })
                }
              >
                {text.giveRemote}
              </button>
            )}{' '}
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

/** Everything the shared screen shows after the lobby. */
export function Game({
  view,
  text,
  game,
  send,
  settings,
}: {
  view: ScreenView;
  text: Messages;
  game: GameUi;
  send: Send;
  /** Sound and motion, which join the host's controls behind one button. */
  settings: ComponentChildren;
}) {
  const [open, setOpen] = useState(false);
  const intro = view.intro && game.intro(view.intro.stepId, view.language);
  const control = (type: 'pause' | 'resume' | 'to-lobby' | 'play-again') => () =>
    send({ type, id: newCommandId() });
  const over = view.phase === 'final';

  return (
    <>
      <Fit>
        {over ? (
          <>
            <h2>{game.finalTitle?.(view.language) ?? text.finalScores}</h2>
            <Standings view={view} ranking places={!game.together} />
          </>
        ) : (
          <>
            {view.pause && (
              <p class="banner" role="status">
                <Cushion seat={0} mood="asleep" class="small-cushion" />
                {pauseText(view, text)}
              </p>
            )}
            {view.intro && intro && (
              // A new key turns the page for each step.
              <div class="intro-page" key={view.intro.stepId}>
                <div class="intro-counts">
                  <p>
                    {view.intro.step + 1} / {view.intro.totalSteps}
                  </p>
                  <DoneCount
                    view={view}
                    done={view.intro.ready.length}
                    total={view.players.filter((player) => player.connected).length}
                  />
                </div>
                <div class="intro-main">
                  <h2>{text.howToPlay}</h2>
                  <Art class="intro-art" svg={intro.art} />
                  <p class="prompt" data-testid="intro-step">
                    {intro.text}
                  </p>
                </div>
              </div>
            )}
            {view.game !== null && (
              <GameSlot
                draw={(element, empty) => game.drawScreen(element, empty ? null : { view })}
              />
            )}
            {view.canControl && view.pause && <HowToList steps={game.howToPlay(view.language)} />}
          </>
        )}
      </Fit>
      {over && <Confetti />}

      <div class="toolbar">
        {view.canControl && (
          <p class="controls">
            {over ? (
              <>
                <button type="button" disabled={!view.canStart} onClick={control('play-again')}>
                  {text.playAgain}
                </button>
                <button type="button" onClick={control('to-lobby')}>
                  {text.backToLobby}
                </button>
              </>
            ) : (
              <>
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
              </>
            )}
          </p>
        )}
        <button type="button" class="plain" onClick={() => setOpen(true)}>
          <span aria-hidden="true">⚙</span> {text.settings}
          {view.otherScreens.length > 0 && <span class="dot" />}
        </button>
        {/* Anyone joining mid-game needs the address. */}
        {!over && view.joinUrl && <p class="small">{view.joinUrl}</p>}
      </div>

      {open && (
        <Card title={text.settings} text={text} close={() => setOpen(false)}>
          {view.canControl && !over && (
            <>
              <p class="controls">
                <ConfirmButton
                  label={text.endGame}
                  confirm={text.confirmEndGame}
                  action={control('to-lobby')}
                />
              </p>
              <ManagePlayers view={view} text={text} send={send} />
              <OtherScreens view={view} text={text} send={send} />
            </>
          )}
          {settings}
        </Card>
      )}
    </>
  );
}
