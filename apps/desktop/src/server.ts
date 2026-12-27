import { randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { extname } from 'node:path';
import { MAX_MESSAGE_LENGTH } from '@couch-chaos/protocol';
import { WebSocket, WebSocketServer } from 'ws';

const DEFAULT_TYPE = 'application/octet-stream';
const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

/** A phone that does not answer within this time counts as disconnected. */
const HEARTBEAT_MS = 5000;

/** What the server needs of the game's host. */
export interface ServedHost {
  connect(connection: string, options: { local: boolean }): void;
  receive(connection: string, raw: string): void;
  disconnect(connection: string): void;
  /** Local network addresses of the host device, most likely first. */
  setAddresses(addresses: readonly string[]): void;
  status(): { playerCount: number };
  /** Stops its timers. */
  stop?(): void;
}

export interface HostServerPorts {
  send(connection: string, message: string): void;
  close(connection: string): void;
  /** The HTTP port that phones connect to. */
  port: number;
}

export type HostFactory<Host extends ServedHost = ServedHost> = (ports: HostServerPorts) => Host;

export interface GameServer<Host extends ServedHost = ServedHost> {
  host: Host;
  port: number;
  close(): Promise<void>;
}

export interface ServerOptions<Host extends ServedHost = ServedHost> {
  /** Everything that is served, by address. It holds `/`. */
  pages: ReadonlyMap<string, Buffer>;
  /** Tried in order. 0 lets the system pick a free port. */
  ports: readonly number[];
  heartbeatMs?: number;
  createHost: HostFactory<Host>;
}

function isFromThisDevice(request: IncomingMessage): boolean {
  const address = request.socket.remoteAddress ?? '';
  return address === '::1' || address.replace('::ffff:', '').startsWith('127.');
}

/** Rejects web pages from elsewhere that try to talk to the game. */
function isOwnPage(request: IncomingMessage): boolean {
  const { origin, host = '' } = request.headers;
  // A name instead of an address could be another site pointing its name at this device.
  if (!/^(localhost|\d+\.\d+\.\d+\.\d+|\[::1\])(:\d+)?$/.test(host)) return false;
  return origin === `http://${host}`;
}

function listen(server: Server, port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const failed = (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE' || error.code === 'EACCES') resolve(false);
      else reject(error);
    };
    server.once('error', failed);
    server.listen(port, '0.0.0.0', () => {
      server.off('error', failed);
      resolve(true);
    });
  });
}

export async function startServer<Host extends ServedHost>(
  options: ServerOptions<Host>,
): Promise<GameServer<Host>> {
  // All files are in memory, so a request can never reach anything else.
  const pages = options.pages;

  const server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0]!;
    const page = pages.get(path);
    const type = CONTENT_TYPES[path === '/' ? '.html' : extname(path)] ?? DEFAULT_TYPE;
    if (!page || (request.method !== 'GET' && request.method !== 'HEAD')) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': page.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : page);
  });

  let listening = false;
  for (const port of options.ports) {
    listening = await listen(server, port);
    if (listening) break;
  }
  if (!listening) throw new Error('No free port for the game server.');
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('No server port.');

  const sockets = new Map<string, WebSocket>();
  const alive = new WeakSet<WebSocket>();

  const close = () => new Promise<void>((resolve) => server.close(() => resolve()));
  let host: Host;
  try {
    host = options.createHost({
      port: address.port,
      send(id, message) {
        const socket = sockets.get(id);
        if (socket?.readyState === WebSocket.OPEN) socket.send(message);
      },
      close: (id) => sockets.get(id)?.close(),
    });
  } catch (error) {
    await close();
    throw error;
  }

  const webSockets = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: MAX_MESSAGE_LENGTH * 4,
    verifyClient: ({ req }: { req: IncomingMessage }) => isOwnPage(req),
  });

  webSockets.on('connection', (socket, request) => {
    const id = randomBytes(8).toString('hex');
    sockets.set(id, socket);
    alive.add(socket);
    host.connect(id, { local: isFromThisDevice(request) });
    socket.on('pong', () => alive.add(socket));
    socket.on('message', (data) => host.receive(id, String(data)));
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      sockets.delete(id);
      host.disconnect(id);
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of sockets.values()) {
      if (!alive.has(socket)) {
        socket.terminate();
        continue;
      }
      alive.delete(socket);
      socket.ping();
    }
  }, options.heartbeatMs ?? HEARTBEAT_MS);

  return {
    host,
    port: address.port,
    close() {
      clearInterval(heartbeat);
      host.stop?.();
      for (const socket of sockets.values()) socket.terminate();
      webSockets.close();
      server.closeAllConnections();
      return close();
    },
  };
}
