/** Which game to play, and what can be downloaded, removed or imported. */
import type { Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, LibraryRequest, ScreenView } from '@couch-chaos/protocol';
import { useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { HowToList } from '../shared/how-to.tsx';
import { useGame } from '../shared/use-game.ts';
import { Card } from './card.tsx';
import { GameIcon } from './game-icon.tsx';
import { gameName, GameName } from './names.tsx';

/**
 * One game to choose: its icon, name and how it is played, the first and last told by that
 * game's own screens once they have loaded.
 */
export function Choice(props: {
  game: ScreenView['games'][number];
  language: Language;
  seat: number;
  chosen: boolean;
  pick(): void;
}) {
  const ui = useGame(props.game.path, false);
  return (
    // A tap anywhere on the card chooses the game. The button is for keys.
    <div class="choice" onClick={props.pick}>
      <button type="button" class="pick" aria-pressed={props.chosen}>
        <GameIcon game={ui} seat={props.seat} />
        <span>
          <GameName game={props.game} language={props.language} />
        </span>
      </button>
      {ui && <HowToList steps={ui.howToPlay(props.language)} />}
    </div>
  );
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
    // With nothing installed there is nothing to be up to date.
    'up-to-date': view.games.length === 0 ? null : text.upToDate,
    failed: text.updateFailed,
  }[library?.state ?? 'idle'];
  // Only one game takes a file of the host's own.
  const shell = view.games.some((game) => game.id === 'bad-answers')
    ? window.CouchChaosShell
    : undefined;
  const offers = library?.available.filter((game) => !game.needsNewApp) ?? [];
  const batch = library?.batch;
  // Left out by an app that cannot do it.
  const showAll =
    batch !== undefined && (offers.length > 1 || (!!batch?.failed && offers.length > 0));
  const size = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);
  const progress =
    library?.state === 'downloading' && batch?.total
      ? fill(text.downloadingAll, { done: String(batch.done), total: String(batch.total) })
      : null;
  const failures = batch?.failed ? fill(text.someFailed, { count: String(batch.failed) }) : null;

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
      {showAll && (
        <div class="row">
          <button
            type="button"
            disabled={!empty || busy}
            onClick={() => ask({ do: 'download-all' })}
          >
            {fill(text.downloadAll, {
              size: size(offers.reduce((sum, game) => sum + game.size, 0)),
            })}
          </button>
        </div>
      )}
      {view.games.length === 0 && <p>{text.noGameYet}</p>}
      <ul class="tiles games">
        {view.games.map((game, index) => (
          <li key={game.id} class={game.id === draft ? 'tile chosen' : 'tile'}>
            <Choice
              game={game}
              language={view.language}
              seat={(index * 2) % 8}
              chosen={game.id === draft}
              pick={() => setPicked(game.id)}
            />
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
            {/* Its own icon arrives with the download. */}
            <span class="game-icon placeholder" aria-hidden="true">
              ?
            </span>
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
                  size: size(game.size),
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
      {(progress ?? failures ?? status) && <p role="status">{progress ?? failures ?? status}</p>}
    </Card>
  );
}
