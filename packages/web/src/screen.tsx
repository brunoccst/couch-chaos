import { isLanguage, LANGUAGES, MAX_PLAYERS, MIN_PLAYERS } from '@couch-chaos/core';
import { fill, MESSAGES, pickLanguage } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenView } from '@couch-chaos/protocol';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { connect, newCommandId, type Connection } from './connection.ts';
import { LANGUAGE_NAMES } from './languages.ts';
import { startNavigation } from './input/navigation.ts';
import { useMotion } from './motion/motion.tsx';
import { qrPath } from './qr.ts';
import { Art, Cushion } from './shared/art/art.tsx';
import { lobbySvg } from './shared/art/lobby.ts';
import { Game, ManagePlayers, OtherScreens, ViewOnly } from './screen-game.tsx';
import { Games } from './screen-games.tsx';
import { HowToList } from './shared/how-to.tsx';
import { SoundControls, useSound } from './sound/sound.tsx';
import { useGame } from './shared/use-game.ts';
import { load, save } from './storage.ts';
import './style.css';

/** Lets the host recognise this screen again after a reload. */
function screenKey(): string {
  const key = load('screen-key') ?? newCommandId();
  save('screen-key', key);
  return key;
}

declare global {
  interface Window {
    /** Present only in the Android app, for what a web page cannot do itself. */
    CouchChaosShell?: { importPrompts(): void };
  }
}

function Screen() {
  const [view, setView] = useState<ScreenView | null>(null);
  const [online, setOnline] = useState(false);
  const connection = useRef<Connection | null>(null);
  const language = view?.language ?? pickLanguage(navigator.languages);
  const text = MESSAGES[language];
  const game = useGame(view?.gamePath, view?.phase === 'lobby');
  const sound = useSound(view, game?.sound ?? null);
  const motion = useMotion(`${view?.phase} ${view && game?.moment(view)} ${view?.players.length}`);

  useEffect(() => {
    const current = connect({
      open() {
        setOnline(true);
        current.send({ type: 'watch', key: screenKey() });
      },
      message(message) {
        if (message.type === 'screen-view') setView(message.view);
      },
      lost: () => setOnline(false),
    });
    connection.current = current;
    return () => current.stop();
  }, []);

  useEffect(startNavigation, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  if (!view || !game) {
    return (
      <main class="screen">
        <p role="status">{text.connecting}</p>
      </main>
    );
  }

  const send = (message: ClientMessage) => connection.current?.send(message);

  if (view.phase !== 'lobby') {
    return (
      <main class="screen stage">
        <Art class="backdrop" svg={game.backdrop()} />
        {!online && <p role="status">{text.reconnecting}</p>}
        <Game view={view} text={text} game={game} send={send} />
        <ViewOnly view={view} text={text} />
        <SoundControls sound={sound} motion={motion} text={text} />
      </main>
    );
  }

  const qr = view.joinUrl === null ? null : qrPath(view.joinUrl);

  return (
    <main class="screen lobby">
      <Art class="backdrop" svg={lobbySvg()} />
      <h1>{text.appName}</h1>
      {!online && <p role="status">{text.reconnecting}</p>}

      <section class="join">
        <h2>{text.scanToJoin}</h2>
        {qr ? (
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
                connection.current?.send({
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
        <h2>
          {text.players}{' '}
          <small>
            {fill(text.playerCount, {
              count: String(view.players.length),
              max: String(MAX_PLAYERS),
            })}
          </small>
        </h2>
        {view.players.length === 0 && <p>{text.waitingForPlayers}</p>}
        <ul data-testid="players">
          {view.players.map((player) => (
            <li key={player.id} class={player.connected ? '' : 'away'}>
              <Cushion seat={player.seat} mood={player.connected ? 'idle' : 'asleep'} />
              <span class="name">{player.name}</span>
              {!player.connected && <small> ({text.away})</small>}
            </li>
          ))}
        </ul>
      </section>

      <ViewOnly view={view} text={text} />
      <OtherScreens view={view} text={text} send={send} />

      {view.canControl && (
        <section class="start">
          <label>
            {game.lengthLabel?.(view.language) ?? text.rounds}
            <select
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
          </label>
          <button
            type="button"
            disabled={!view.canStart}
            onClick={() => send({ type: 'start', id: newCommandId() })}
          >
            {text.start}
          </button>
          {!view.canStart && <p>{fill(text.needPlayers, { min: String(MIN_PLAYERS) })}</p>}
          {window.CouchChaosShell && (
            <button type="button" onClick={() => window.CouchChaosShell?.importPrompts()}>
              {text.importPrompts}
            </button>
          )}
          <ManagePlayers view={view} text={text} send={send} />
          <Games view={view} text={text} send={send} />
          <details>
            <summary>{text.howToPlay}</summary>
            <HowToList steps={game.howToPlay(view.language)} />
          </details>
        </section>
      )}

      <SoundControls sound={sound} motion={motion} text={text} />

      {view.canControl && (
        <label class="language">
          {text.language}
          <select
            value={view.language}
            onChange={(event) => {
              const next = event.currentTarget.value;
              if (!isLanguage(next)) return;
              connection.current?.send({
                type: 'set-language',
                id: newCommandId(),
                language: next,
              });
            }}
          >
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </label>
      )}
    </main>
  );
}

render(<Screen />, document.getElementById('app')!);
