/** Which game to play, and what can be downloaded, removed or imported. */
import type { Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, LibraryRequest, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { HowToList } from '../shared/how-to.tsx';
import { useGame } from '../shared/use-game.ts';
import { Card } from './card.tsx';
import { Downloads, megabytes, Removing } from './downloads.tsx';
import { FilterRow, useFilter } from './filter.tsx';
import { GameIcon } from './game-icon.tsx';
import { gameName, GameName } from './names.tsx';
import { useCatalogue, type Catalogue } from './use-catalogue.ts';
import { useRemoval, type Removal } from './use-removal.ts';

type Offered = NonNullable<ScreenView['library']>['available'][number];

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
        <GameIcon svg={ui?.icon?.()} seat={props.seat} />
        <span>
          <GameName game={props.game} language={props.language} />
        </span>
      </button>
      {ui && <HowToList steps={ui.howToPlay(props.language)} />}
    </div>
  );
}

/**
 * A game that is not installed, grayed out: the same icon, name and steps, told by the
 * catalogue that the lobby carries, and a button that alone downloads it.
 */
function Offer(props: {
  game: Offered;
  entry: Catalogue[string] | undefined;
  language: Language;
  seat: number;
  text: Messages;
  disabled: boolean;
  /** How this game stands in the download that runs, if it is part of it. */
  fetching: 'downloading' | 'downloaded' | null;
  download(): void;
}) {
  const { game, entry, language, text, fetching } = props;
  const name = gameName(game, language);
  const size = megabytes(game.size, language);
  const state = fetching && text[fetching];
  return (
    <li class={entry ? 'tile offer' : 'tile offer bare'} data-game={game.id}>
      <div class="about">
        {entry && <GameIcon svg={entry.icon} seat={props.seat} />}
        <span class="title">
          <GameName game={game} language={language} />
        </span>
        {entry && <HowToList steps={entry.steps[language]} />}
      </div>
      {game.needsNewApp ? (
        <p>{fill(text.needsNewApp, { name })}</p>
      ) : (
        <button
          type="button"
          // The name is above it, so only a reader without the picture needs it here.
          aria-label={state ? `${name}: ${state}` : fill(text.getGame, { name, size })}
          disabled={props.disabled}
          onClick={props.download}
        >
          {state ?? fill(text.downloadGame, { size })}
        </button>
      )}
    </li>
  );
}

/**
 * "Remove all" beside its group's heading. It asks first, and "Keep" then covers the place
 * that was pressed, so that a second tap there keeps the games.
 */
function RemoveAll(props: { count: number; text: Messages; disabled: boolean; remove(): void }) {
  const { text } = props;
  const [width, setWidth] = useState<number | null>(null);
  const asking = width !== null;
  const button = useRef<HTMLButtonElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);

  // What was asked about is no longer what is there.
  useEffect(() => setWidth(null), [props.count, props.disabled]);
  // The focus follows the question there and back, for keys and controllers.
  useLayoutEffect(() => {
    if (asking === asked.current) return;
    asked.current = asking;
    (asking ? keep.current : button.current)?.focus({ preventScroll: true });
  }, [asking]);

  if (!asking) {
    return (
      <button
        ref={button}
        type="button"
        disabled={props.disabled}
        onClick={(event) => setWidth(event.currentTarget.offsetWidth)}
      >
        {text.removeAllGames}
      </button>
    );
  }
  return (
    <>
      <p role="alert">{fill(text.removeAllQuestion, { count: String(props.count) })}</p>
      <button
        type="button"
        onClick={() => {
          setWidth(null);
          props.remove();
        }}
      >
        {text.removeAllConfirm}
      </button>
      <button
        ref={keep}
        type="button"
        style={{ minWidth: `${width}px` }}
        onClick={() => setWidth(null)}
      >
        {text.keep}
      </button>
    </>
  );
}

/**
 * Keeps the focus with a game that moves between the groups, as its buttons are replaced.
 * Without this, keys and controllers would be left with nothing to press.
 */
function useFocusWithGame() {
  const list = useRef<HTMLDivElement>(null);
  const last = useRef<{ element: Element; game: string } | null>(null);
  useLayoutEffect(() => {
    const had = last.current;
    if (!had || had.element.isConnected) return;
    const active = document.activeElement;
    if (active && active !== document.body && active.tagName !== 'DIALOG') return;
    list.current
      ?.querySelector<HTMLElement>(`[data-game="${had.game}"] button:not(:disabled)`)
      // The list stays where it is.
      ?.focus({ preventScroll: true });
  });
  const remember = (event: Event) => {
    const element = event.target as Element;
    const game = element.closest('[data-game]')?.getAttribute('data-game');
    last.current = game ? { element, game } : null;
  };
  return { list, remember };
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
  const catalogue = useCatalogue();
  // A game that was removed meanwhile cannot be chosen.
  const draft = view.games.some((game) => game.id === picked) ? picked! : view.selectedGame;
  const { library } = view;
  const { removal, failed, forget, start } = useRemoval(view);
  const focus = useFocusWithGame();
  const { fits, row } = useFilter(catalogue, [...view.games, ...(library?.available ?? [])]);
  // With the place each game has in its full list, which its cushion goes by.
  const installed = view.games
    .map((game, index) => ({ game, index }))
    .filter((g) => fits(g.game.id));
  const available = (library?.available ?? [])
    .map((game, index) => ({ game, index: view.games.length + index }))
    .filter((g) => fits(g.game.id));
  const chosen = view.games.find((game) => game.id === draft);
  // Bots do not count: nothing of theirs is lost.
  const empty = view.players.every((player) => player.bot);
  const busy =
    removal !== null ||
    library?.state === 'checking' ||
    library?.state === 'downloading' ||
    library?.appCheck === 'checking';
  const ask = (request: LibraryRequest) => {
    forget();
    send({ type: 'library', id: newCommandId(), request });
  };
  const remove = (what: Removal) =>
    start(what, () =>
      send({
        type: 'library',
        id: newCommandId(),
        request: what.game === null ? { do: 'remove-all' } : { do: 'remove', game: what.game },
      }),
    );
  const removable = view.games.filter((game) => game.removable).length;
  const status = {
    idle: null,
    cancelled: text.cancelled,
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
  const showAll = batch !== undefined && offers.length > 0;
  const downloading = library?.state === 'downloading';
  const failures = batch?.failed ? fill(text.someFailed, { count: String(batch.failed) }) : null;
  const note = downloading || removal ? null : failed ? text.removeFailed : (failures ?? status);

  return (
    <Card
      title={text.chooseGame}
      size="full"
      text={text}
      close={close}
      {...(library && {
        middle: removal ? (
          <Removing
            label={
              removal.game === null
                ? text.removingAllGames
                : fill(text.removingGame, { name: removal.name })
            }
          />
        ) : (
          <Downloads
            view={view}
            text={text}
            offered={showAll ? offers.reduce((sum, game) => sum + game.size, 0) : null}
            disabled={!empty || busy}
            downloadAll={() => ask({ do: 'download-all' })}
            cancel={() => ask({ do: 'cancel-download' })}
          />
        ),
        end: note && <p role="status">{note}</p>,
      })}
      note={
        chosen &&
        !fits(chosen.id) &&
        fill(text.chosenGame, { name: gameName(chosen, view.language) })
      }
      dirty={draft !== view.selectedGame}
      save={() => {
        if (draft !== view.selectedGame) {
          send({ type: 'select-game', id: newCommandId(), game: draft });
        }
      }}
    >
      <FilterRow {...row} text={text} />
      <div class="shelves" ref={focus.list} onFocusCapture={focus.remember}>
        {view.games.length === 0 && <p>{text.noGameYet}</p>}
        {library && installed.length > 0 && (
          <div class="shelf">
            <h3 id="games-downloaded">{text.gamesDownloaded}</h3>
            {library.removeAll && removable > 1 && (
              <RemoveAll
                count={removable}
                text={text}
                disabled={!empty || busy}
                remove={() => remove({ game: null, name: '' })}
              />
            )}
          </div>
        )}
        {installed.length > 0 && (
          <ul class="tiles games" aria-labelledby={library ? 'games-downloaded' : undefined}>
            {installed.map(({ game, index }) => (
              <li
                key={game.id}
                data-game={game.id}
                class={game.id === draft ? 'tile chosen' : 'tile'}
              >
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
                    onClick={() => remove({ game: game.id, name: gameName(game, view.language) })}
                  >
                    {removal && (removal.game === null || removal.game === game.id)
                      ? text.removing
                      : fill(text.removeGame, { name: gameName(game, view.language) })}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {/* Once the catalogue has been read, or has turned out to be missing. */}
        {library && catalogue && available.length > 0 && (
          <>
            <div class="shelf">
              <h3 id="games-available">{text.gamesAvailable}</h3>
            </div>
            <ul class="tiles games" aria-labelledby="games-available">
              {available.map(({ game, index }) => (
                <Offer
                  key={game.id}
                  game={game}
                  entry={catalogue[game.id]}
                  language={view.language}
                  seat={(index * 2) % 8}
                  text={text}
                  disabled={!empty || busy}
                  fetching={
                    library.download?.finished.includes(game.id)
                      ? 'downloaded'
                      : library.download?.game === game.id
                        ? 'downloading'
                        : null
                  }
                  download={() => ask({ do: 'download', game: game.id })}
                />
              ))}
            </ul>
          </>
        )}
      </div>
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
    </Card>
  );
}
