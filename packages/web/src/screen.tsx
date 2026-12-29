import { MESSAGES, pickLanguage } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenView } from '@couch-chaos/protocol';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { connect, newCommandId, type Connection } from './connection.ts';
import { startNavigation } from './input/navigation.ts';
import type { GameUi } from './game-ui.ts';
import { Lobby } from './lobby/lobby.tsx';
import { useMotion } from './motion/motion.tsx';
import { NO_GAME } from './no-game.ts';
import { Game, ViewOnly } from './screen-game.tsx';
import { Backdrop } from './shared/art/art.tsx';
import { gameLook, SceneChange } from './shared/game-look.tsx';
import { useHostScreen } from './sound/host-screen.ts';
import { SoundControls, useSound } from './sound/sound.tsx';
import { useGame } from './shared/use-game.ts';
import { load, save } from './storage.ts';
import './style.css';
import './lobby/lobby.css';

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

/** A host that restarts for a moment is not worth a word. */
const LOST_AFTER_MS = 2000;

/** True once the connection has been gone for a while. */
function useLost(online: boolean): boolean {
  const [lost, setLost] = useState(false);
  useEffect(() => {
    if (online) return setLost(false);
    const timer = window.setTimeout(() => setLost(true), LOST_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [online]);
  return lost;
}

function Screen() {
  const [view, setView] = useState<ScreenView | null>(null);
  const [online, setOnline] = useState(false);
  const lost = useLost(online);
  const connection = useRef<Connection | null>(null);
  const language = view?.language ?? pickLanguage(navigator.languages);
  const text = MESSAGES[language];
  const loaded = useGame(view?.gamePath, view?.phase === 'lobby');
  const last = useRef<GameUi | null>(null);
  // While the first game's screens load, the lobby stays as it is, with its open card.
  const game = view && view.games.length === 0 ? NO_GAME : (loaded ?? last.current);
  last.current = game;
  const ownSound = useSound(view, game?.sound ?? null);
  const ownMotion = useMotion(
    `${view?.phase} ${view && game?.moment(view)} ${view?.players.length}`,
  );
  const { sound, motion } = useHostScreen(view, ownSound, ownMotion, (message) =>
    connection.current?.send(message),
  );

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
      <main class="screen stage" {...gameLook(game)}>
        <Backdrop svg={game.backdrop()} />
        {lost && <p role="status">{text.reconnecting}</p>}
        <ViewOnly view={view} text={text} />
        <Game
          view={view}
          text={text}
          game={game}
          send={send}
          settings={<SoundControls sound={sound} motion={motion} text={text} />}
        />
        {game.scene && (
          <SceneChange scene={`${view.phase} ${view.intro?.stepId} ${game.scene(view)}`} />
        )}
      </main>
    );
  }

  return (
    <Lobby
      view={view}
      text={text}
      game={game}
      online={!lost}
      send={send}
      sound={sound}
      motion={motion}
    />
  );
}

render(<Screen />, document.getElementById('app')!);
