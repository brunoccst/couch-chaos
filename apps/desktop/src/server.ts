import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { extname, join, relative, sep } from 'node:path';
import { createBadAnswers, STARTER_PROMPTS, type Prompt } from '@couch-chaos/bad-answers';
import { createHost, type Host } from '@couch-chaos/host-runtime';
import { MAX_MESSAGE_LENGTH } from '@couch-chaos/protocol';
import { WebSocket, WebSocketServer } from 'ws';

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

export interface GameServer {
  host: Host;
  port: number;
  close(): Promise<void>;
}

export interface ServerOptions {
  /** Folder with the built pages. */
  webRoot: string;
  /** Tried in order. 0 lets the system pick a free port. */
  ports: readonly number[];
  heartbeatMs?: number;
  /** Instead of the prompts that come with the game. */
  prompts?: readonly Prompt[];
}

/** All files are read at start, so a request can never reach outside the folder. */
function readPages(webRoot: string): Map<string, { type: string; body: Buffer }> {
  const pages = new Map<string, { type: string; body: Buffer }>();
  for (const entry of readdirSync(webRoot, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    pages.set(`/${relative(webRoot, file).split(sep).join('/')}`, {
      type: CONTENT_TYPES[extname(entry.name)] ?? 'application/octet-stream',
      body: readFileSync(file),
    });
  }
  const index = pages.get('/index.html');
  if (!index) throw new Error(`No index.html in ${webRoot}`);
  pages.set('/', index);
  return pages;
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

export async function startServer(options: ServerOptions): Promise<GameServer> {
  const pages = readPages(options.webRoot);

  const server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0]!;
    const page = pages.get(path);
    if (!page || (request.method !== 'GET' && request.method !== 'HEAD')) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': page.type,
      'Content-Length': page.body.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : page.body);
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

  let wakeTimer: NodeJS.Timeout | undefined;
  const host: Host = createHost(
    {
      port: address.port,
      now: () => performance.now(),
      wakeAt(time) {
        clearTimeout(wakeTimer);
        if (time !== null) wakeTimer = setTimeout(() => host.wake(), time - performance.now());
      },
      newSecret: () => randomBytes(16).toString('hex'),
      send(id, message) {
        const socket = sockets.get(id);
        if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
      },
      close: (id) => sockets.get(id)?.close(),
    },
    { game: createBadAnswers(options.prompts ?? STARTER_PROMPTS) },
  );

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
      clearTimeout(wakeTimer);
      for (const socket of sockets.values()) socket.terminate();
      webSockets.close();
      server.closeAllConnections();
      return new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
