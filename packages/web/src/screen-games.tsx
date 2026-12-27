import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, LibraryRequest, ScreenView } from '@couch-chaos/protocol';
import { newCommandId } from './connection.ts';

/** In the lobby: which game to play, and what can be downloaded or removed. */
export function Games({
  view,
  text,
  send,
}: {
  view: ScreenView;
  text: Messages;
  send(message: ClientMessage): void;
}) {
  const nameOf = (game: { id: string; names: Record<string, string> }) =>
    game.names[view.language] ?? game.names['en'] ?? game.id;
  const selected = view.games.find((game) => game.id === view.selectedGame);
  const { library } = view;
  const empty = view.players.length === 0;
  const busy = library?.state === 'checking' || library?.state === 'downloading';
  const ask = (request: LibraryRequest) => send({ type: 'library', id: newCommandId(), request });
  const status = {
    idle: null,
    checking: text.checking,
    downloading: text.downloading,
    'up-to-date': text.upToDate,
    failed: text.updateFailed,
  }[library?.state ?? 'idle'];

  const app = library?.app;

  return (
    <>
      {app && (
        <div class="app-update">
          <p>{fill(text.appAvailable, { version: app.version })}</p>
          {app.canInstall ? (
            <button
              type="button"
              disabled={!empty || busy}
              onClick={() => ask({ do: 'update-app' })}
            >
              {fill(text.updateApp, { size: (app.size / 1024 / 1024).toFixed(1) })}
            </button>
          ) : (
            <p class="small">{text.appByHand}</p>
          )}
        </div>
      )}
      <details class="games">
        <summary>
          {text.games}: {selected && nameOf(selected)}
        </summary>
        <ul class="manage">
          {view.games.map((game) => (
            <li key={game.id}>
              <label>
                <input
                  type="radio"
                  name="game"
                  checked={game.id === view.selectedGame}
                  onChange={() => send({ type: 'select-game', id: newCommandId(), game: game.id })}
                />
                {nameOf(game)}
              </label>
              {library && game.removable && (
                <button
                  type="button"
                  disabled={!empty || busy}
                  onClick={() => ask({ do: 'remove', game: game.id })}
                >
                  {fill(text.removeGame, { name: nameOf(game) })}
                </button>
              )}
            </li>
          ))}
          {library?.available.map((game) => (
            <li key={game.id}>
              {game.needsNewApp ? (
                <span>{fill(text.needsNewApp, { name: nameOf(game) })}</span>
              ) : (
                <button
                  type="button"
                  disabled={!empty || busy}
                  onClick={() => ask({ do: 'download', game: game.id })}
                >
                  {fill(text.getGame, {
                    name: nameOf(game),
                    size: (game.size / 1024 / 1024).toFixed(1),
                  })}
                </button>
              )}
            </li>
          ))}
        </ul>
        {library && (
          <>
            <p>
              <button type="button" disabled={!empty || busy} onClick={() => ask({ do: 'check' })}>
                {text.checkUpdates}
              </button>
            </p>
            <label>
              <input
                type="checkbox"
                checked={library.auto}
                onChange={(event) => ask({ do: 'set-auto', on: event.currentTarget.checked })}
              />
              {text.autoUpdates}
            </label>
            {!empty && <p class="small">{text.emptyLobbyOnly}</p>}
            {status && <p role="status">{status}</p>}
          </>
        )}
      </details>
    </>
  );
}
