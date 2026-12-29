import {
  holdRemote,
  leaveRemote,
  NO_REMOTE,
  passRemote,
  people,
  Session,
  type GameModule,
  type Language,
  type Player,
  type PlayerId,
  type Remote,
} from '@couch-chaos/core';
import {
  parseClientMessage,
  type ClientMessage,
  type ControlMessage,
  type ErrorCode,
  type HostMessage,
  type Library,
  type LibraryRequest,
  type PlayerView,
  type ScreenSettings,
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
  /** Milliseconds. Only differences matter. */
  now(): number;
  /**
   * Call wake() once now() reaches `time`. Each call replaces the one before,
   * and null means that no call is needed.
   */
  wakeAt(time: number | null): void;
  /** The HTTP port that phones connect to. */
  port: number;
  /** Passes a screen's request about updates and games to the app, if it can handle it. */
  library?(request: LibraryRequest): void;
}

export interface Host {
  /** `local` is true for a connection from the host device itself. */
  connect(connection: ConnectionId, options: { local: boolean }): void;
  receive(connection: ConnectionId, raw: string): void;
  disconnect(connection: ConnectionId): void;
  /** The time asked for with wakeAt() has come. */
  wake(): void;
  /** Local network addresses of the host device, most likely first. */
  setAddresses(addresses: readonly string[]): void;
  /**
   * Everything the host knows, as text. It holds the players' secret tokens, so a shell
   * keeps it in memory only.
   */
  snapshot(): string;
  /**
   * Carries on in a new host, with the same connections still open and the same clock.
   * Call it before anything else.
   */
  restore(snapshot: string): void;
  /** For the shell's own dialogs, such as confirming before closing. Bots are not counted. */
  status(): { playerCount: number; language: Language };
  settings(): Required<LobbySettings>;
  /** What the app knows about updates, for the screens that may control the game. */
  setLibrary(library: Library): void;
}

interface Connection {
  local: boolean;
  role: 'unknown' | 'screen' | 'player';
  playerId?: PlayerId;
  /** A shared screen's own secret, which outlives its connections. */
  screenKey?: string;
}

interface Saved {
  session: ReturnType<Session<unknown, unknown, unknown, unknown>['snapshot']>;
  connections: [ConnectionId, Connection][];
  seatByCommand: [string, PlayerId][];
  allowedScreens: string[];
  screenCodes: [string, string][];
  addresses: string[];
  selected: string | null;
  game: string;
  library: Library | null;
  remote: Remote;
  pausedBy: string | null;
  screen: ScreenSettings | null;
  screenRev: number;
}

/** A game that can be chosen in the lobby. */
export interface HostedGame {
  module: GameModule<unknown, unknown, unknown, unknown>;
  /** Where the pages find the game's screens. */
  path?: string;
  names?: Record<string, string>;
  removable?: boolean;
}

/** What is chosen in the lobby, which outlives a reload of the host. */
export interface LobbySettings {
  game?: string;
  language?: Language;
  rounds?: number;
}

/** Stands in while no game is installed. It is never listed, and cannot be started. */
const NO_GAME: HostedGame = {
  module: {
    id: '',
    introSteps: [],
    parseCommand: () => null,
    start: () => ({ state: null, effects: [{ type: 'finish' }] }),
    handle: (state) => ({ state, effects: [] }),
    screenView: () => null,
    playerView: () => null,
  },
};

export interface HostOptions {
  /** The first is chosen unless `settings` names another. */
  games: readonly HostedGame[];
  settings?: LobbySettings;
}

/** FNV-1a. The host's only source of randomness is its unguessable strings. */
function toFraction(secret: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < secret.length; i += 1) {
    hash = Math.imul(hash ^ secret.charCodeAt(i), 0x01000193);
  }
  return (hash >>> 0) / 0x1_0000_0000;
}

export function createHost(ports: HostPorts, options: HostOptions): Host {
  const connections = new Map<ConnectionId, Connection>();
  const games = new Map(options.games.map((game) => [game.module.id, game]));
  const wanted = options.settings?.game;
  let chosen = (wanted !== undefined && games.get(wanted)) || options.games[0] || NO_GAME;
  let library: Library | null = null;
  /** Which seat each join or claim command got, in case its answer was lost. */
  const seatByCommand = new Map<string, PlayerId>();
  const session = new Session(chosen.module, {
    now: () => ports.now(),
    newSecret: () => ports.newSecret(),
    random: () => toFraction(ports.newSecret()),
  });
  if (options.settings?.language) session.setLanguage(options.settings.language);
  if (options.settings?.rounds !== undefined) session.setRounds(options.settings.rounds);
  /** Screens on other devices that the host has given the controls. */
  const allowedScreens = new Set<string>();
  /** The short number by which the host tells other screens apart. */
  const screenCodes = new Map<string, string>();
  let addresses: string[] = [];
  let selected: string | null = null;
  let wakingAt: number | null = null;
  let remote: Remote = NO_REMOTE;
  /** Who may use the remote now, and when that changes by itself. */
  let holder: PlayerId | null = null;
  let remoteWakeAt: number | null = null;
  let pausedBy: string | null = null;
  /** How the host device's own screen sounds and moves. */
  let screen: ScreenSettings | null = null;
  let screenRev = 0;

  function syncRemote(): void {
    const held = holdRemote(remote, session.players, ports.now());
    remote = held.remote;
    holder = held.holder;
    remoteWakeAt = held.wakeAt;
  }

  function sessionView() {
    const intro =
      session.phase === 'intro'
        ? {
            step: session.introStep,
            stepId: session.introStepId(),
            totalSteps: session.introSteps(),
            ready: [...session.ready],
          }
        : null;
    return {
      phase: session.phase,
      turn: session.turn,
      clock: session.clock(),
      pause: session.pause,
      pausedBy: session.pause === 'host' ? pausedBy : null,
      intro,
    };
  }

  function canControl(connection: Connection): boolean {
    if (connection.role !== 'screen') return false;
    return connection.local || allowedScreens.has(connection.screenKey ?? '');
  }

  function codeFor(key: string): string {
    let code = screenCodes.get(key);
    while (code === undefined) {
      const next = String(1000 + Math.floor(toFraction(ports.newSecret()) * 9000));
      if (![...screenCodes.values()].includes(next)) code = next;
    }
    screenCodes.set(key, code);
    return code;
  }

  function otherScreens(): ScreenView['otherScreens'] {
    const keys = new Set<string>();
    for (const { role, local, screenKey } of connections.values()) {
      if (role === 'screen' && !local && screenKey !== undefined) keys.add(screenKey);
    }
    return [...keys].map((key) => ({ code: codeFor(key), allowed: allowedScreens.has(key) }));
  }

  const screenPlayers = () =>
    session.players.map(({ id, name, seat, connected, bot }) => ({
      id,
      name,
      seat,
      connected,
      ...(bot && { bot }),
    }));

  const installed = () =>
    [...games.values()].map(({ module, names = {}, removable = false, path }) => ({
      id: module.id,
      names,
      removable,
      ...(path && { path }),
      bots: module.botMove !== undefined,
    }));

  function screenView(connection: Connection): ScreenView {
    const controls = canControl(connection);
    const { local, screenKey } = connection;
    return {
      ...sessionView(),
      language: session.language,
      players: screenPlayers(),
      remote: holder,
      screenSettings: local ? { rev: screenRev, values: screen } : null,
      rounds: session.rounds,
      roundChoices: session.roundChoices(),
      games: installed(),
      selectedGame: chosen.module.id,
      library: controls ? library : null,
      standings: session.standings(),
      canStart: games.size > 0 && session.canStart(),
      gamePath: chosen.path ?? '',
      game: session.screenGame(),
      joinUrl: selected === null ? null : `http://${selected}:${ports.port}/`,
      addresses: controls ? [...addresses] : [],
      selectedAddress: selected,
      canControl: controls,
      screenCode: local || screenKey === undefined ? null : codeFor(screenKey),
      otherScreens: local ? otherScreens() : [],
    };
  }

  function playerView(player: Player): PlayerView {
    const standing = session.standings().find((candidate) => candidate.id === player.id)!;
    return {
      ...sessionView(),
      playerId: player.id,
      name: player.name,
      seat: player.seat,
      playerCount: session.players.length,
      score: standing.score,
      rank: session.phase === 'final' ? standing.rank : null,
      gamePath: chosen.path ?? '',
      game: session.playerGame(player.id),
      remote:
        player.id === holder
          ? {
              canSkip: session.skipIsHarmless(),
              canStart: games.size > 0 && session.canStart(),
              language: session.language,
              players: screenPlayers(),
              games: installed(),
              selectedGame: chosen.module.id,
              rounds: session.rounds,
              roundChoices: session.roundChoices(),
              screen,
            }
          : null,
    };
  }

  function update(id: ConnectionId, connection: Connection): void {
    if (connection.role === 'screen') {
      ports.send(id, { type: 'screen-view', view: screenView(connection) });
      return;
    }
    const player = session.players.find((candidate) => candidate.id === connection.playerId);
    if (player) ports.send(id, { type: 'player-view', view: playerView(player) });
  }

  function updateAll(): void {
    syncRemote();
    for (const [id, connection] of connections) update(id, connection);
    scheduleWake();
  }

  function scheduleWake(): void {
    const times = [session.wakeAt(), remoteWakeAt].filter((time) => time !== null);
    const next = times.length > 0 ? Math.min(...times) : null;
    if (next === wakingAt) return;
    wakingAt = next;
    ports.wakeAt(next);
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
    ports.send(id, { type: 'seated', playerId: player.id, token: player.rejoinToken });
    session.setConnected(player.id, true);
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
      const player = session.findByToken(message.token);
      if (player) seat(id, connection, player);
      else refuse(id, message.id, 'unknown-player');
      return;
    }

    const earlier = session.players.find((player) => player.id === seatByCommand.get(message.id));
    if (earlier) {
      seat(id, connection, earlier);
      return;
    }

    if (message.type === 'join') {
      // Nobody joins a host without a game, which would also keep it from downloading one.
      if (!games.size) {
        refuse(id, message.id, 'no-game');
        return;
      }
      const result = session.join(message.name);
      if (!result.ok) {
        refuse(id, message.id, result.code, 'suggestion' in result ? result.suggestion : undefined);
        return;
      }
      seatByCommand.set(message.id, result.player.id);
      seat(id, connection, result.player);
      return;
    }

    const player = session.claim(message.name);
    if (!player) {
      refuse(id, message.id, 'unknown-player');
      return;
    }
    seatByCommand.set(message.id, player.id);
    seat(id, connection, player);
  }

  /** What the player with the remote may ask for, at this moment. */
  function remoteMay(playerId: PlayerId, message: ControlMessage): boolean {
    syncRemote();
    if (playerId !== holder) return false;
    switch (message.type) {
      case 'set-language':
      case 'set-rounds':
      case 'select-game':
      case 'start':
        return session.phase === 'lobby';
      case 'remove-player':
        return session.phase === 'lobby' && message.playerId !== playerId;
      case 'add-bot':
        return session.phase === 'lobby';
      case 'play-again':
        return session.phase === 'final';
      case 'skip':
        return session.skipIsHarmless();
      case 'pause':
      case 'resume':
      case 'to-lobby':
      case 'pass-remote':
      case 'set-screen':
        return true;
      // Downloads, updates, the network and other screens stay on the shared screen.
      case 'library':
      case 'select-address':
      case 'allow-screen':
        return false;
    }
  }

  /** `by` is the player with the remote, or null for a shared screen. */
  function changeScreen(settings: Partial<ScreenSettings>, by: Player | null): boolean {
    const { music, effects, muted, calm } = { ...screen, ...settings };
    // The screen itself sends all of them first.
    if (music === undefined || effects === undefined) return false;
    if (muted === undefined || calm === undefined) return false;
    screen = { music, effects, muted, calm };
    if (by) screenRev += 1;
    return true;
  }

  function handRemote(playerId: PlayerId): boolean {
    const heir = people(session.players).find((player) => player.id === playerId);
    if (!heir?.connected) return false;
    remote = passRemote(playerId);
    return true;
  }

  /**
   * Returns true if something visible changed. `by` is the player with the remote, or null
   * for a shared screen.
   */
  function control(message: ControlMessage, by: Player | null): boolean {
    switch (message.type) {
      case 'set-language':
        return session.setLanguage(message.language);
      case 'set-rounds':
        return session.setRounds(message.rounds);
      case 'select-address':
        if (!addresses.includes(message.address)) return false;
        selected = message.address;
        return true;
      case 'select-game': {
        const game = games.get(message.game);
        if (!game || !session.useGame(game.module)) return false;
        chosen = game;
        return true;
      }
      case 'library':
        // Nothing is downloaded or removed while anyone has joined.
        if (people(session.players).length === 0 || message.request.do === 'set-auto') {
          ports.library?.(message.request);
        }
        return false;
      case 'start':
        return games.size > 0 && session.start();
      case 'play-again':
        return session.playAgain();
      case 'skip':
        return session.skip(message.turn);
      case 'pause': {
        const paused = session.setPaused(true);
        if (paused) pausedBy = by?.name ?? null;
        return paused;
      }
      case 'resume':
        return session.setPaused(false);
      case 'to-lobby':
        return session.toLobby();
      case 'remove-player':
        return removePlayer(message.playerId);
      case 'add-bot':
        return games.size > 0 && session.addBot();
      case 'allow-screen':
        return allowScreen(message.code, message.allowed);
      case 'pass-remote':
        return handRemote(message.playerId);
      case 'set-screen':
        return changeScreen(message.settings, by);
    }
  }

  function allowScreen(code: string, allowed: boolean): boolean {
    const key = [...screenCodes].find(([, candidate]) => candidate === code)?.[0];
    if (key === undefined) return false;
    if (allowed) allowedScreens.add(key);
    else allowedScreens.delete(key);
    return true;
  }

  function removePlayer(playerId: PlayerId): boolean {
    for (const [id, connection] of connections) {
      if (connection.playerId !== playerId) continue;
      connections.delete(id);
      ports.send(id, { type: 'removed' });
      ports.close(id);
    }
    remote = leaveRemote(remote, session.players, playerId);
    return session.remove(playerId);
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
          if (message.key !== undefined) connection.screenKey = message.key;
          // The host screen lists the others, so everyone's view may change.
          updateAll();
          return;
        case 'join':
        case 'claim':
        case 'rejoin':
          takeSeat(id, connection, message);
          return;
        case 'ready':
          if (connection.playerId !== undefined && session.markReady(connection.playerId)) {
            updateAll();
          }
          return;
        case 'game':
          if (connection.playerId === undefined) return;
          if (session.command(connection.playerId, message.command)) updateAll();
          return;
        default: {
          const by =
            connection.playerId === undefined
              ? null
              : (session.players.find((player) => player.id === connection.playerId) ?? null);
          const allowed = by
            ? remoteMay(by.id, message)
            : canControl(connection) &&
              (message.type !== 'allow-screen' || connection.local) &&
              // A second screen has its own sound and animations.
              (message.type !== 'set-screen' || connection.local);
          if (!allowed) refuse(id, message.id, 'not-allowed');
          else if (control(message, by)) updateAll();
          else update(id, connection);
        }
      }
    },

    disconnect(id) {
      const connection = connections.get(id);
      if (!connection) return;
      connections.delete(id);
      if (connection.role === 'screen') updateAll();
      if (connection.playerId === undefined) return;
      session.setConnected(connection.playerId, false);
      updateAll();
    },

    wake() {
      // A timer that fires early is set again.
      wakingAt = null;
      const changed = session.wake();
      if (changed || (remoteWakeAt !== null && ports.now() >= remoteWakeAt)) updateAll();
      else scheduleWake();
    },

    snapshot() {
      const saved: Saved = {
        session: session.snapshot(),
        connections: [...connections],
        seatByCommand: [...seatByCommand],
        allowedScreens: [...allowedScreens],
        screenCodes: [...screenCodes],
        addresses,
        selected,
        game: chosen.module.id,
        library,
        remote,
        pausedBy,
        screen,
        screenRev,
      };
      return JSON.stringify(saved);
    },

    restore(snapshot) {
      const saved = JSON.parse(snapshot) as Saved;
      chosen = games.get(saved.game) ?? chosen;
      session.useGame(chosen.module);
      library = saved.library;
      session.restore(saved.session as Parameters<typeof session.restore>[0]);
      for (const [id, connection] of saved.connections) connections.set(id, connection);
      for (const [command, player] of saved.seatByCommand) seatByCommand.set(command, player);
      for (const key of saved.allowedScreens) allowedScreens.add(key);
      for (const [key, code] of saved.screenCodes) screenCodes.set(key, code);
      addresses = saved.addresses;
      selected = saved.selected;
      remote = saved.remote ?? NO_REMOTE;
      pausedBy = saved.pausedBy ?? null;
      screen = saved.screen ?? null;
      screenRev = saved.screenRev ?? 0;
      syncRemote();
      scheduleWake();
    },

    status: () => ({ playerCount: people(session.players).length, language: session.language }),

    settings: () => ({
      game: chosen.module.id,
      language: session.language,
      rounds: session.rounds,
    }),

    setLibrary(next) {
      library = next;
      updateAll();
    },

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
