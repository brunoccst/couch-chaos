/** The full pages of the remote: choosing a game, settings and players. */
import { isLanguage, LANGUAGES } from '@couch-chaos/core';
import type { ScreenSettings } from '@couch-chaos/protocol';
import { fill } from '@couch-chaos/i18n';
import { useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { LANGUAGE_NAMES } from '../languages.ts';
import { Card } from '../lobby/card.tsx';
import { FilterRow, useFilter } from '../lobby/filter.tsx';
import { Choice } from '../lobby/games.tsx';
import { gameName } from '../lobby/names.tsx';
import { useCatalogue } from '../lobby/use-catalogue.ts';
import { ConfirmButton } from '../screen-game.tsx';
import { Cushion } from '../shared/art/art.tsx';
import { RemoteIcon } from '../shared/remote-icon.tsx';
import type { RemoteProps } from './remote.tsx';

type Props = RemoteProps & { close(): void };

export function GamesCard({ view, language, text, send, close }: Props) {
  const remote = view.remote!;
  const [picked, setPicked] = useState<string | null>(null);
  // A game that was removed meanwhile cannot be chosen.
  const draft = remote.games.some((game) => game.id === picked) ? picked! : remote.selectedGame;

  const { fits, row } = useFilter(useCatalogue(), remote.games);
  const chosen = remote.games.find((game) => game.id === draft);

  return (
    <Card
      note={
        chosen && !fits(chosen.id) && fill(text.chosenGame, { name: gameName(chosen, language) })
      }
      title={text.chooseGame}
      size="full"
      text={text}
      close={close}
      dirty={draft !== remote.selectedGame}
      save={() => {
        if (draft !== remote.selectedGame) {
          send({ type: 'select-game', id: newCommandId(), game: draft });
        }
      }}
    >
      <FilterRow {...row} text={text} />
      <ul class="tiles games">
        {remote.games.map(
          (game, index) =>
            fits(game.id) && (
              <li key={game.id} class={game.id === draft ? 'tile chosen' : 'tile'}>
                <Choice
                  game={game}
                  language={language}
                  seat={(index * 2) % 8}
                  chosen={game.id === draft}
                  pick={() => setPicked(game.id)}
                />
              </li>
            ),
        )}
      </ul>
    </Card>
  );
}

/** The shared screen's settings. They change at once, so that they can be tried. */
export function SettingsCard({ view, text, online, send, close }: Props) {
  const remote = view.remote!;
  const { screen } = remote;
  const change = (settings: Partial<ScreenSettings>) =>
    send({ type: 'set-screen', id: newCommandId(), settings });

  const slider = (key: 'music' | 'effects', label: string) => (
    <label>
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.1}
        value={screen![key]}
        disabled={!online}
        onChange={(event) => change({ [key]: Number(event.currentTarget.value) })}
      />
    </label>
  );
  const check = (key: 'muted' | 'calm', label: string) => (
    <label class="check">
      <input
        type="checkbox"
        checked={screen![key]}
        disabled={!online}
        onChange={(event) => change({ [key]: event.currentTarget.checked })}
      />
      {label}
    </label>
  );

  return (
    <Card title={text.settings} size="full" text={text} close={close}>
      {screen && (
        <>
          <section>
            <h3>{text.sound}</h3>
            {slider('music', text.music)}
            {slider('effects', text.effects)}
            {check('muted', text.muteAll)}
          </section>
          <section>
            <h3>{text.animations}</h3>
            {check('calm', text.calm)}
          </section>
        </>
      )}
      {view.phase === 'lobby' && (
        <section>
          <h3 id="screen-language">{text.screenLanguage}</h3>
          <select
            aria-labelledby="screen-language"
            value={remote.language}
            disabled={!online}
            onChange={(event) => {
              const next = event.currentTarget.value;
              if (isLanguage(next)) {
                send({ type: 'set-language', id: newCommandId(), language: next });
              }
            }}
          >
            {LANGUAGES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGE_NAMES[code]}
              </option>
            ))}
          </select>
        </section>
      )}
    </Card>
  );
}

/** Who gets the remote and, in the lobby, who is removed. */
export function PlayersCard({ view, text, online, send, close }: Props) {
  const lobby = view.phase === 'lobby';
  return (
    <Card title={lobby ? text.players : text.passRemote} size="full" text={text} close={close}>
      <ul class="people">
        {view.remote!.players.map((player) => (
          <li key={player.id} class={player.connected ? 'tile' : 'tile away'}>
            <Cushion seat={player.seat} bot={player.bot} />
            <span class="name">
              {player.id === view.playerId && <RemoteIcon label={text.hasRemote} />} {player.name}
            </span>
            {player.id !== view.playerId && (
              <>
                {!player.bot && (
                  <button
                    type="button"
                    disabled={!online || !player.connected}
                    onClick={() => {
                      send({ type: 'pass-remote', id: newCommandId(), playerId: player.id });
                      close();
                    }}
                  >
                    {text.giveRemote}
                  </button>
                )}
                {lobby && (
                  <ConfirmButton
                    label={text.remove}
                    confirm={text.tapToRemove}
                    action={() =>
                      send({ type: 'remove-player', id: newCommandId(), playerId: player.id })
                    }
                  />
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
