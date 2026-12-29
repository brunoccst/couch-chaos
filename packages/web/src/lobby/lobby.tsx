/** The shared screen before a game: one page that never scrolls, with cards for the rest. */
import { MAX_PLAYERS } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import type { GameUi } from '../game-ui.ts';
import type { Motion } from '../motion/motion.tsx';
import { qrPath } from '../qr.ts';
import { ViewOnly } from '../screen-game.tsx';
import { Backdrop, Cushion } from '../shared/art/art.tsx';
import { RemoteIcon } from '../shared/remote-icon.tsx';
import { startHint } from '../start-hint.ts';
import { lobbySvg } from '../shared/art/lobby.ts';
import type { Sound } from '../sound/sound.tsx';
import { loadForReload, saveForReload } from '../storage.ts';
import { GameIcon } from './game-icon.tsx';
import { GamesCard } from './games.tsx';
import { GameName } from './names.tsx';
import { PlayersCard } from './players.tsx';
import { SettingsCard } from './settings.tsx';

type Open = 'settings' | 'players' | 'games';

const OPEN_GAMES = 'open-games';

export function Lobby({
  view,
  text,
  game,
  online,
  send,
  sound,
  motion,
}: {
  view: ScreenView;
  text: Messages;
  game: GameUi;
  online: boolean;
  send(message: ClientMessage): void;
  sound: Sound;
  motion: Motion;
}) {
  // The host reloads this page after it installs a game. The game list must still be open then.
  const [open, setOpenNow] = useState<Open | null>(() =>
    loadForReload(OPEN_GAMES) ? 'games' : null,
  );
  // Saved at once, so that a reload right after a tap still finds it.
  const setOpen = (next: Open | null) => {
    saveForReload(OPEN_GAMES, next === 'games' ? 'open' : null);
    setOpenNow(next);
  };
  // Leaving the lobby closes it for good. A reload does not run this.
  useEffect(() => () => saveForReload(OPEN_GAMES, null), []);
  const close = () => setOpen(null);
  const qr = view.joinUrl === null ? null : qrPath(view.joinUrl);
  const selected = view.games.find(({ id }) => id === view.selectedGame);
  const noGame = view.games.length === 0;
  const manageable = view.players.length > 0 || view.otherScreens.length > 0;

  return (
    <main class="screen lobby">
      <Backdrop svg={lobbySvg()} />
      <header class="top">
        <h1>{text.appName}</h1>
        <button type="button" class="plain" onClick={() => setOpen('settings')}>
          <span aria-hidden="true">⚙</span> {text.settings}
          {view.library?.app && <span class="dot" />}
        </button>
      </header>
      {!online && <p role="status">{text.reconnecting}</p>}

      <div class="boards">
        <section class="join">
          <h2>{text.scanToJoin}</h2>
          {noGame ? (
            // No code to scan: whoever joined would keep the host from downloading a game.
            <p data-testid="no-game">{text.noGameYet}</p>
          ) : qr ? (
            <>
              <svg
                class="qr"
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                shape-rendering="crispEdges"
                role="img"
                aria-label={view.joinUrl!}
              >
                <rect width={qr.size} height={qr.size} fill="#fff" />
                <path d={qr.path} fill="#000" />
              </svg>
              <p class="address" data-testid="join-url">
                {view.joinUrl}
              </p>
              <p>{text.sameWifi}</p>
            </>
          ) : (
            <p role="alert">{text.noNetwork}</p>
          )}
          {view.canControl && view.addresses.length > 1 && (
            <label>
              {text.networkAddress}
              <select
                value={view.selectedAddress ?? ''}
                onChange={(event) =>
                  send({
                    type: 'select-address',
                    id: newCommandId(),
                    address: event.currentTarget.value,
                  })
                }
              >
                {view.addresses.map((address) => (
                  <option key={address} value={address}>
                    {address}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>

        <section class="players">
          <div class="heading">
            <h2>
              {text.players}{' '}
              <small>
                {fill(text.playerCount, {
                  count: String(view.players.length),
                  max: String(MAX_PLAYERS),
                })}
              </small>
            </h2>
            {view.canControl && (
              <button
                type="button"
                class="plain"
                disabled={!manageable}
                onClick={() => setOpen('players')}
              >
                {text.playerSettings}
                {view.otherScreens.length > 0 && <span class="dot" />}
              </button>
            )}
          </div>
          {view.players.length === 0 && <p>{text.waitingForPlayers}</p>}
          <ul data-testid="players">
            {view.players.map((player) => (
              <li key={player.id} class={player.connected ? '' : 'away'}>
                <Cushion
                  seat={player.seat}
                  bot={player.bot}
                  mood={player.connected ? 'idle' : 'asleep'}
                />
                <span class="who">
                  {player.id === view.remote && <RemoteIcon label={text.hasRemote} />}
                  <span class="name">{player.name}</span>
                  {!player.connected && <small> ({text.away})</small>}
                  {player.bot && view.canControl && (
                    <button
                      type="button"
                      class="plain remove-bot"
                      aria-label={fill(text.removeBot, { name: player.name })}
                      onClick={() =>
                        send({ type: 'remove-player', id: newCommandId(), playerId: player.id })
                      }
                    >
                      ✕
                    </button>
                  )}
                </span>
              </li>
            ))}
            {view.canControl && !noGame && view.players.length < MAX_PLAYERS && (
              <li class="add" role="none">
                <button
                  type="button"
                  class="plain add-bot"
                  onClick={() => send({ type: 'add-bot', id: newCommandId() })}
                >
                  <span aria-hidden="true">+</span>
                  {text.addBot}
                </button>
              </li>
            )}
          </ul>
        </section>
      </div>

      <ViewOnly view={view} text={text} />

      {view.canControl && (
        <section class="start">
          <div class="picks">
            <span id="selected-game">{text.selectedGame}</span>
            <button
              type="button"
              class="plain"
              data-testid="game"
              aria-describedby="selected-game"
              onClick={() => setOpen('games')}
            >
              {/* The loaded screens may still be the previous game's. */}
              {game.icon && game.id === selected?.id && <GameIcon svg={game.icon()} seat={0} />}
              {selected && <GameName game={selected} language={view.language} />}
              {noGame && text.chooseGame}
            </button>
            {!noGame && (
              <>
                <label for="rounds">{game.lengthLabel?.(view.language) ?? text.rounds}</label>
                <select
                  id="rounds"
                  value={view.rounds}
                  onChange={(event) =>
                    send({
                      type: 'set-rounds',
                      id: newCommandId(),
                      rounds: Number(event.currentTarget.value),
                    })
                  }
                >
                  {view.roundChoices.map((rounds) => (
                    <option key={rounds} value={rounds}>
                      {game.lengthName?.(rounds, view.language) ?? rounds}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          <button
            type="button"
            class="go"
            disabled={!view.canStart}
            onClick={() => send({ type: 'start', id: newCommandId() })}
          >
            {text.start}
            {!view.canStart && !noGame && <small>{startHint(view.players, selected, text)}</small>}
          </button>
        </section>
      )}

      {open === 'settings' && (
        <SettingsCard
          view={view}
          text={text}
          send={send}
          sound={sound}
          motion={motion}
          close={close}
        />
      )}
      {open === 'players' && view.canControl && (
        <PlayersCard view={view} text={text} send={send} close={close} />
      )}
      {open === 'games' && view.canControl && (
        <GamesCard view={view} text={text} send={send} close={close} />
      )}
    </main>
  );
}
