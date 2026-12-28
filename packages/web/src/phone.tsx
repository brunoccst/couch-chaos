import { isLanguage, LANGUAGES, MAX_NAME_LENGTH, type Language } from '@couch-chaos/core';
import { fill, MESSAGES, pickLanguage } from '@couch-chaos/i18n';
import type { ClientMessage, ErrorCode, HostMessage, PlayerView } from '@couch-chaos/protocol';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { connect, newCommandId, type Connection } from './connection.ts';
import { LANGUAGE_NAMES } from './languages.ts';
import { Seated } from './phone-game.tsx';
import { gameLook } from './shared/game-look.tsx';
import { useGame } from './shared/use-game.ts';
import { load, save } from './storage.ts';
import './style.css';

type Command = Extract<ClientMessage, { type: 'join' | 'claim' | 'rejoin' }>;

interface Problem {
  code: ErrorCode;
  suggestion?: string;
}

type State =
  | { at: 'connecting' }
  | { at: 'form'; problem?: Problem }
  | { at: 'seated'; view: PlayerView }
  | { at: 'replaced' }
  | { at: 'removed' };

function initialLanguage(): Language {
  const saved = load('language');
  return isLanguage(saved) ? saved : pickLanguage(navigator.languages);
}

function Phone() {
  const [language, setLanguage] = useState(initialLanguage);
  const [state, setState] = useState<State>({ at: 'connecting' });
  const [online, setOnline] = useState(false);
  const [name, setName] = useState(() => load('name') ?? '');
  const connection = useRef<Connection | null>(null);
  /** A join or claim that has no answer yet. It is sent again after reconnecting. */
  const pending = useRef<Command | null>(null);
  const text = MESSAGES[language];
  const game = useGame(
    state.at === 'seated' ? state.view.gamePath : undefined,
    state.at === 'seated' && state.view.phase === 'lobby',
  );

  useEffect(() => {
    function receive(message: HostMessage): void {
      switch (message.type) {
        case 'seated':
          pending.current = null;
          save('token', message.token);
          return;
        case 'player-view':
          save('name', message.view.name);
          setName(message.view.name);
          setState({ at: 'seated', view: message.view });
          return;
        case 'error': {
          // A press of the remote that came too late. The next view shows how things stand.
          if (message.code === 'not-allowed') return;
          pending.current = null;
          // The host restarted or no longer knows this phone.
          if (message.code === 'unknown-player') save('token', null);
          const problem: Problem | undefined =
            message.code === 'unknown-player'
              ? undefined
              : {
                  code: message.code,
                  ...(message.suggestion && { suggestion: message.suggestion }),
                };
          setState(problem ? { at: 'form', problem } : { at: 'form' });
          return;
        }
        case 'replaced':
          connection.current?.stop();
          setState({ at: 'replaced' });
          return;
        case 'removed':
          connection.current?.stop();
          save('token', null);
          setState({ at: 'removed' });
          return;
      }
    }

    const current = connect({
      open() {
        setOnline(true);
        const token = load('token');
        if (token) current.send({ type: 'rejoin', id: newCommandId(), token });
        else if (pending.current) current.send(pending.current);
        else setState((previous) => (previous.at === 'form' ? previous : { at: 'form' }));
      },
      message: receive,
      lost: () => setOnline(false),
    });
    connection.current = current;

    // A phone that slept may hold a dead socket that still looks open.
    let stopped = false;
    const wake = () => {
      if (document.visibilityState === 'visible' && !stopped) current.reconnect();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      stopped = true;
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      current.stop();
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function request(type: 'join' | 'claim', requested: string): void {
    const command: Command = { type, id: newCommandId(), name: requested };
    pending.current = command;
    connection.current?.send(command);
  }

  function problemText({ code, suggestion = '' }: Problem): string {
    if (code === 'game-full') return text.gameFull;
    if (code === 'no-game') return text.hostHasNoGame;
    if (code === 'name-taken') return fill(text.nameTaken, { suggestion });
    if (code === 'name-away') return text.nameAway;
    return text.badName;
  }

  // The lobby keeps its own look; a game's begins with the game.
  const playing = state.at === 'seated' && state.view.phase !== 'lobby' && game;

  return (
    <main
      class={state.at === 'seated' && state.view.remote ? 'phone holding' : 'phone'}
      {...(playing ? gameLook(playing) : {})}
    >
      {playing && <div class="phone-backdrop" aria-hidden="true" />}
      <h1>{text.appName}</h1>
      {!online && state.at !== 'replaced' && state.at !== 'removed' && (
        <p role="status">{state.at === 'connecting' ? text.connecting : text.reconnecting}</p>
      )}

      {state.at === 'form' && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            request('join', name);
          }}
        >
          <label for="name">{text.yourName}</label>
          <input
            id="name"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            autocomplete="off"
            enterkeyhint="go"
            required
            onInput={(event) => setName(event.currentTarget.value)}
          />
          <button type="submit" disabled={!online}>
            {text.join}
          </button>
          {state.problem && <p role="alert">{problemText(state.problem)}</p>}
          {state.problem?.code === 'name-away' && (
            <button type="button" onClick={() => request('claim', name)}>
              {text.thatsMe}
            </button>
          )}
          {state.problem?.suggestion && (
            <button type="button" onClick={() => request('join', state.problem!.suggestion!)}>
              {fill(text.joinAs, { suggestion: state.problem.suggestion })}
            </button>
          )}
        </form>
      )}

      {state.at === 'seated' && game && (
        <Seated
          view={state.view}
          language={language}
          text={text}
          online={online}
          game={game}
          send={(message) => connection.current?.send(message)}
        />
      )}

      {state.at === 'removed' && (
        <section>
          <p>{text.removed}</p>
          <button
            type="button"
            onClick={() => {
              setState({ at: 'connecting' });
              connection.current?.reconnect();
            }}
          >
            {text.joinAgain}
          </button>
        </section>
      )}

      {state.at === 'replaced' && (
        <section>
          <p>{text.replaced}</p>
          <button
            type="button"
            onClick={() => {
              setState({ at: 'connecting' });
              connection.current?.reconnect();
            }}
          >
            {text.playHere}
          </button>
        </section>
      )}

      <select
        aria-label={text.language}
        value={language}
        onChange={(event) => {
          const next = event.currentTarget.value;
          if (!isLanguage(next)) return;
          save('language', next);
          setLanguage(next);
        }}
      >
        {LANGUAGES.map((code) => (
          <option key={code} value={code}>
            {LANGUAGE_NAMES[code]}
          </option>
        ))}
      </select>
    </main>
  );
}

render(<Phone />, document.getElementById('app')!);
