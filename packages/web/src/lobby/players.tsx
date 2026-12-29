/** Removing players, and which other screens may control the game. */
import type { Messages } from '@couch-chaos/i18n';
import type { ClientMessage, ScreenView } from '@couch-chaos/protocol';
import { useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { OtherScreens } from '../screen-game.tsx';
import { Cushion } from '../shared/art/art.tsx';
import { RemoteIcon } from '../shared/remote-icon.tsx';
import { Card } from './card.tsx';

export function PlayersCard({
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
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  const [holder, setHolder] = useState<string | null>(null);
  // Someone who left meanwhile gets nothing.
  const heir = view.players.find((player) => player.id === holder && player.connected);
  const shown = heir && !marked.has(heir.id) ? heir.id : view.remote;
  // Someone who left meanwhile needs no removing.
  const leaving = view.players.filter((player) => marked.has(player.id));
  const toggle = (id: string) => {
    const next = new Set(marked);
    if (!next.delete(id)) next.add(id);
    setMarked(next);
  };

  return (
    <Card
      title={text.playerSettings}
      text={text}
      close={close}
      dirty={leaving.length > 0 || shown !== view.remote}
      save={() => {
        if (shown && shown !== view.remote) {
          send({ type: 'pass-remote', id: newCommandId(), playerId: shown });
        }
        for (const player of leaving) {
          send({ type: 'remove-player', id: newCommandId(), playerId: player.id });
        }
      }}
    >
      {view.players.length === 0 && <p>{text.waitingForPlayers}</p>}
      <ul class={view.players.length > 4 ? 'tiles people many' : 'tiles people'}>
        {view.players.map((player) => (
          <li key={player.id} class={marked.has(player.id) ? 'tile leaving' : 'tile'}>
            <Cushion seat={player.seat} bot={player.bot} />
            <span class="name">
              {player.id === shown && <RemoteIcon label={text.hasRemote} />} {player.name}
            </span>
            {!player.bot && (
              <button
                type="button"
                disabled={player.id === shown || !player.connected || marked.has(player.id)}
                onClick={() => setHolder(player.id)}
              >
                {text.giveRemote}
              </button>
            )}
            <button type="button" onClick={() => toggle(player.id)}>
              {marked.has(player.id) ? text.keep : text.remove}
            </button>
          </li>
        ))}
      </ul>
      <OtherScreens view={view} text={text} send={send} />
    </Card>
  );
}
