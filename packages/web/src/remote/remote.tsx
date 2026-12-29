/**
 * The controls of the player who holds the remote: a panel in the lobby and on the final
 * scoreboard, and during a game one small button that opens them from the bottom.
 */
import { MAX_PLAYERS, type Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, PlayerView, RemoteView } from '@couch-chaos/protocol';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import type { GameUi } from '../game-ui.ts';
import { GameIcon } from '../lobby/game-icon.tsx';
import { GameName } from '../lobby/names.tsx';
import { ConfirmButton } from '../screen-game.tsx';
import { RemoteIcon } from '../shared/remote-icon.tsx';
import { startHint } from '../start-hint.ts';
import { GamesCard, PlayersCard, SettingsCard } from './cards.tsx';
import './remote.css';

export interface RemoteProps {
  view: PlayerView;
  language: Language;
  text: Messages;
  online: boolean;
  game: GameUi;
  send(message: ClientMessage): void;
}

type Open = 'sheet' | 'games' | 'settings' | 'players';

type Press = 'start' | 'pause' | 'resume' | 'play-again' | 'to-lobby';

export function Remote(props: RemoteProps) {
  const { view, language, text, online, game, send } = props;
  const remote: RemoteView = view.remote!;
  // Whatever is open closes by itself when the game moves to its next moment.
  const moment = `${view.phase} ${view.turn}`;
  const [opened, setOpened] = useState<{ what: Open; at: string } | null>(null);
  const open = opened?.at === moment ? opened.what : null;
  const show = (what: Open) => setOpened({ what, at: moment });
  const close = () => setOpened(null);
  const press = (type: Press) => () => send({ type, id: newCommandId() });
  const { screen } = remote;
  const selected = remote.games.find(({ id }) => id === remote.selectedGame);
  const bots = remote.players.filter((player) => player.bot).length;

  const muteButton = screen && (
    <button
      type="button"
      class="plain"
      disabled={!online}
      onClick={() =>
        send({ type: 'set-screen', id: newCommandId(), settings: { muted: !screen.muted } })
      }
    >
      {screen.muted ? text.unmuteTv : text.muteTv}
    </button>
  );
  const settingsButton = (
    <button type="button" class="plain" onClick={() => show('settings')}>
      <span aria-hidden="true">⚙</span> {text.settings}
    </button>
  );
  const passButton = (
    <button type="button" class="plain" onClick={() => show('players')}>
      {text.passRemote}
    </button>
  );
  const title = (
    <h3>
      <RemoteIcon /> {text.youHaveRemote}
    </h3>
  );
  const cards = (
    <>
      {open === 'games' && <GamesCard {...props} close={close} />}
      {open === 'settings' && <SettingsCard {...props} close={close} />}
      {open === 'players' && <PlayersCard {...props} close={close} />}
    </>
  );

  if (view.phase === 'lobby') {
    return (
      <div class="remote-panel" data-testid="remote">
        {title}
        <div class="remote-picks">
          <span id="remote-game">{text.selectedGame}</span>
          <button
            type="button"
            class="plain"
            aria-describedby="remote-game"
            data-testid="remote-game"
            onClick={() => show('games')}
          >
            {/* The loaded screens may still be the previous game's. */}
            {game.icon && game.id === selected?.id && <GameIcon svg={game.icon()} seat={0} />}
            {selected && <GameName game={selected} language={language} />}
          </button>
          <label for="remote-rounds">{game.lengthLabel?.(language) ?? text.rounds}</label>
          <select
            id="remote-rounds"
            value={remote.rounds}
            disabled={!online}
            onChange={(event) =>
              send({
                type: 'set-rounds',
                id: newCommandId(),
                rounds: Number(event.currentTarget.value),
              })
            }
          >
            {remote.roundChoices.map((rounds) => (
              <option key={rounds} value={rounds}>
                {game.lengthName?.(rounds, language) ?? rounds}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          class="go"
          disabled={!online || !remote.canStart}
          onClick={press('start')}
        >
          {text.start}
        </button>
        {!remote.canStart && remote.players.some((player) => player.bot) && (
          <p class="small">{startHint(remote.players, selected, text)}</p>
        )}
        <button
          type="button"
          class="plain"
          disabled={!online || remote.players.length >= MAX_PLAYERS}
          onClick={() => send({ type: 'add-bot', id: newCommandId() })}
        >
          {bots > 0 ? fill(text.addBotCount, { count: String(bots) }) : `+ ${text.addBot}`}
        </button>
        <div class="remote-grid">
          {settingsButton}
          <button type="button" class="plain" onClick={() => show('players')}>
            {text.players}
          </button>
        </div>
        {cards}
      </div>
    );
  }

  if (view.phase === 'final') {
    return (
      <div class="remote-panel" data-testid="remote">
        {title}
        <button
          type="button"
          class="go"
          disabled={!online || !remote.canStart}
          onClick={press('play-again')}
        >
          {text.playAgain}
        </button>
        <div class="remote-grid">
          <button type="button" class="plain" disabled={!online} onClick={press('to-lobby')}>
            {text.backToLobby}
          </button>
          {muteButton}
          {settingsButton}
          {passButton}
        </div>
        {cards}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        class="remote-open plain"
        aria-label={text.remoteButton}
        onClick={() => show('sheet')}
      >
        <RemoteIcon />
      </button>
      {open === 'sheet' && (
        <Sheet label={text.youHaveRemote} close={close}>
          {title}
          <div class="remote-grid">
            <button
              type="button"
              class={remote.canSkip ? undefined : 'wide'}
              disabled={!online}
              onClick={press(view.pause === 'host' ? 'resume' : 'pause')}
            >
              {view.pause === 'host' ? text.resume : text.pauseGame}
            </button>
            {remote.canSkip && (
              <button
                type="button"
                disabled={!online}
                onClick={() => send({ type: 'skip', id: newCommandId(), turn: view.turn })}
              >
                {text.skip}
              </button>
            )}
            {muteButton}
            {settingsButton}
            {passButton}
            <ConfirmButton
              class="ending"
              label={text.endGame}
              confirm={text.tapToEndGame}
              action={press('to-lobby')}
            />
            <button type="button" class="wide plain" onClick={close}>
              {text.close}
            </button>
          </div>
        </Sheet>
      )}
      {cards}
    </>
  );
}

/** A panel over the bottom of the page, which stays as it was underneath. */
function Sheet(props: { label: string; close(): void; children: ComponentChildren }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    sheet.showModal();
    return () => sheet.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      class="sheet"
      aria-label={props.label}
      onCancel={(event) => {
        event.preventDefault();
        props.close();
      }}
      // A tap beside the panel closes it.
      onClick={(event) => {
        if (event.target === event.currentTarget) props.close();
      }}
    >
      <div class="sheet-body">{props.children}</div>
    </dialog>
  );
}
