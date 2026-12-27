import {
  claim,
  findByToken,
  join,
  setConnected,
  type Language,
  type Player,
  type PlayerId,
} from '@couch-chaos/core';
import {
  parseClientMessage,
  type ClientMessage,
  type ErrorCode,
  type HostMessage,
  type ScreenView,
} from '@couch-chaos/protocol';

export * from './addresses.ts';

export type ConnectionId = string;

/** What a platform shell provides to the shared host logic. */
export interface HostPorts {
  send(connection: ConnectionId, message: HostMessage): void;
  close(connection: ConnectionId): void;
  /** An unguessable random string. */
  newSecret(): string;
  /** The HTTP port that phones connect to. */
  port: number;
}

export interface Host {
  /** `local` is true for a connection from the host device itself. */
  connect(connection: ConnectionId, options: { local: boolean }): void;
  receive(connection: ConnectionId, raw: string): void;
  disconnect(connection: ConnectionId): void;
  /** Local network addresses of the host device, most likely first. */
  setAddresses(addresses: readonly string[]): void;
  /** For the shell's own dialogs, such as confirming before closing. */
  status(): { playerCount: number; language: Language };
}

interface Connection {
  local: boolean;
  role: 'unknown' | 'screen' | 'player';
  playerId?: PlayerId;
}

export function createHost(ports: HostPorts): Host {
  const connections = new Map<ConnectionId, Connection>();
  /** Which seat each join or claim command got, in case its answer was lost. */
  const seatByCommand = new Map<string, PlayerId>();
  let players: Player[] = [];
  let language: Language = 'en';
  let addresses: string[] = [];
  let selected: string | null = null;

  function screenView(local: boolean): ScreenView {
    return {
      phase: 'lobby',
      language,
      players: players.map(({ id, name, connected }) => ({ id, name, connected })),
      joinUrl: selected === null ? null : `http://${selected}:${ports.port}/`,
      addresses: local ? [...addresses] : [],
      selectedAddress: selected,
      canControl: local,
    };
  }

  function update(id: ConnectionId, connection: Connection): void {
    if (connection.role === 'screen') {
      ports.send(id, { type: 'screen-view', view: screenView(connection.local) });
      return;
    }
    const player = players.find((candidate) => candidate.id === connection.playerId);
    if (player) {
      const view = { phase: 'lobby' as const, name: player.name, playerCount: players.length };
      ports.send(id, { type: 'player-view', view });
    }
  }

  function updateAll(): void {
    for (const [id, connection] of connections) update(id, connection);
  }

  function refuse(
    connection: ConnectionId,
    id: string,
    code: ErrorCode,
    suggestion?: string,
  ): void {
    const message: HostMessage = { type: 'error', id, code };
    if (suggestion !== undefined) message.suggestion = suggestion;
    ports.send(connection, message);
  }

  /** Binds a connection to a seat. Any older connection for that seat is dropped. */
  function seat(id: ConnectionId, connection: Connection, player: Player): void {
    for (const [otherId, other] of connections) {
      if (otherId !== id && other.playerId === player.id) {
        connections.delete(otherId);
        ports.send(otherId, { type: 'replaced' });
        ports.close(otherId);
      }
    }
    connection.role = 'player';
    connection.playerId = player.id;
    players = setConnected(players, player.id, true);
    ports.send(id, { type: 'seated', playerId: player.id, token: player.rejoinToken });
    updateAll();
  }

  function takeSeat(
    id: ConnectionId,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'join' | 'claim' | 'rejoin' }>,
  ): void {
    // One connection holds at most one seat.
    if (connection.role !== 'unknown') {
      update(id, connection);
      return;
    }

    if (message.type === 'rejoin') {
      const player = findByToken(players, message.token);
      if (player) seat(id, connection, player);
      else refuse(id, message.id, 'unknown-player');
      return;
    }

    const earlier = players.find((player) => player.id === seatByCommand.get(message.id));
    if (earlier) {
      seat(id, connection, earlier);
      return;
    }

    if (message.type === 'join') {
      const result = join(players, message.name, ports.newSecret);
      if (!result.ok) {
        refuse(id, message.id, result.code, 'suggestion' in result ? result.suggestion : undefined);
        return;
      }
      players = result.players;
      seatByCommand.set(message.id, result.player.id);
      seat(id, connection, result.player);
      return;
    }

    const result = claim(players, message.name, ports.newSecret);
    if (!result) {
      refuse(id, message.id, 'unknown-player');
      return;
    }
    players = result.players;
    seatByCommand.set(message.id, result.player.id);
    seat(id, connection, result.player);
  }

  function control(
    id: ConnectionId,
    connection: Connection,
    message: Extract<ClientMessage, { type: 'set-language' | 'select-address' }>,
  ): void {
    if (!connection.local || connection.role !== 'screen') {
      refuse(id, message.id, 'not-allowed');
      return;
    }
    if (message.type === 'set-language') language = message.language;
    else if (addresses.includes(message.address)) selected = message.address;
    updateAll();
  }

  return {
    connect(id, { local }) {
      connections.set(id, { local, role: 'unknown' });
    },

    receive(id, raw) {
      const connection = connections.get(id);
      const message = parseClientMessage(raw);
      if (!connection || !message) return;

      switch (message.type) {
        case 'watch':
          if (connection.role === 'player') return;
          connection.role = 'screen';
          update(id, connection);
          return;
        case 'join':
        case 'claim':
        case 'rejoin':
          takeSeat(id, connection, message);
          return;
        case 'set-language':
        case 'select-address':
          control(id, connection, message);
          return;
      }
    },

    disconnect(id) {
      const connection = connections.get(id);
      if (!connection) return;
      connections.delete(id);
      if (connection.playerId === undefined) return;
      players = setConnected(players, connection.playerId, false);
      updateAll();
    },

    status: () => ({ playerCount: players.length, language }),

    setAddresses(next) {
      const unchanged =
        next.length === addresses.length && next.every((address, i) => address === addresses[i]);
      if (unchanged) return;
      addresses = [...next];
      if (selected === null || !addresses.includes(selected)) selected = addresses[0] ?? null;
      updateAll();
    },
  };
}
