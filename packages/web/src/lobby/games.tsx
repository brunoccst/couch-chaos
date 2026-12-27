/** Which game to play, and what can be downloaded, removed or imported. */
import type { Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, LibraryRequest, ScreenView } from '@couch-chaos/protocol';
import { useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { Cushion } from '../shared/art/art.tsx';
import { HowToList } from '../shared/how-to.tsx';
import { useGame } from '../shared/use-game.ts';
import { Card } from './card.tsx';
import { gameName, GameName } from './names.tsx';

/** How one game is played, told by that game's own screens once they have loaded. */
function Steps({ path, language }: { path: string | undefined; language: Language }) {
  const game = useGame(path, false);
  return game && <HowToList steps={game.howToPlay(language)} />;
}

export function GamesCard({
  view,
  text,
  send,
  close,
}: {
  view: ScreenView;
  text: Messages;
  send(message: ClientMessage): void;
  close(): void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // A game that was removed meanwhile cannot be chosen.
  const draft = view.games.some((game) => game.id === picked) ? picked! : view.selectedGame;
  const { library } = view;
  const empty = view.players.length === 0;
  const busy =
    library?.state === 'checking' ||
    library?.state === 'downloading' ||
    library?.appCheck === 'checking';
  const ask = (request: LibraryRequest) => send({ type: 'library', id: newCommandId(), request });
  const status = {
    idle: null,
    checking: text.checking,
    downloading: text.downloading,
    'up-to-date': text.upToDate,
    failed: text.updateFailed,
  }[library?.state ?? 'idle'];
  const shell = window.CouchChaosShell;

  return (
    <Card
      title={text.chooseGame}
      size="full"
      text={text}
      close={close}
      dirty={draft !== view.selectedGame}
      save={() => {
        if (draft !== view.selectedGame) {
          send({ type: 'select-game', id: newCommandId(), game: draft });
        }
      }}
    >
      <ul class="tiles games">
        {view.games.map((game, index) => (
          <li key={game.id} class={game.id === draft ? 'tile chosen' : 'tile'}>
            {/* A tap anywhere on the card chooses the game. The button is for keys. */}
            <div class="choice" onClick={() => setPicked(game.id)}>
              <button type="button" class="pick" aria-pressed={game.id === draft}>
                <Cushion seat={(index * 2) % 8} />
                <span>
                  <GameName game={game} language={view.language} />
                </span>
              </button>
              <Steps path={game.path} language={view.language} />
            </div>
            {library && game.removable && (
              <button
                type="button"
                disabled={!empty || busy}
                onClick={() => ask({ do: 'remove', game: game.id })}
              >
                {fill(text.removeGame, { name: gameName(game, view.language) })}
              </button>
            )}
          </li>
        ))}
        {library?.available.map((game) => (
          <li key={game.id} class="offer">
            {game.needsNewApp ? (
              <p>{fill(text.needsNewApp, { name: gameName(game, view.language) })}</p>
            ) : (
              <button
                type="button"
                disabled={!empty || busy}
                onClick={() => ask({ do: 'download', game: game.id })}
              >
                {fill(text.getGame, {
                  name: gameName(game, view.language),
                  size: (game.size / 1024 / 1024).toFixed(1),
                })}
              </button>
            )}
          </li>
        ))}
      </ul>
      {(library || shell) && (
        <div class="row">
          {library && (
            <button type="button" disabled={!empty || busy} onClick={() => ask({ do: 'check' })}>
              {text.checkUpdates}
            </button>
          )}
          {shell && (
            <button type="button" onClick={() => shell.importPrompts()}>
              {text.importPrompts}
            </button>
          )}
        </div>
      )}
      {library && !empty && <p class="small">{text.emptyLobbyOnly}</p>}
      {status && <p role="status">{status}</p>}
    </Card>
  );
}
