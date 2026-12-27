import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBadAnswers, STARTER_PROMPTS } from '@couch-chaos/bad-answers';
import { createHost } from '@couch-chaos/host-runtime';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { startServer, type GameServer } from './server.ts';

let webRoot: string;
let server: GameServer;

beforeAll(async () => {
  webRoot = mkdtempSync(join(tmpdir(), 'couch-chaos-web-'));
  writeFileSync(join(webRoot, 'index.html'), '<title>phone</title>');
  server = await startServer({
    webRoot,
    ports: [0],
    heartbeatMs: 50,
    createHost: (ports) =>
      createHost(
        {
          port: ports.port,
          send: (id, message) => ports.send(id, JSON.stringify(message)),
          close: (id) => ports.close(id),
          newSecret: () => String(Math.random()),
          now: () => performance.now(),
          wakeAt: () => {},
        },
        { game: createBadAnswers(STARTER_PROMPTS) },
      ),
  });
});

afterAll(async () => {
  await server.close();
  rmSync(webRoot, { recursive: true, force: true });
});

function status(path: string): Promise<number> {
  return new Promise((resolve, reject) => {
    request({ host: '127.0.0.1', port: server.port, path }, (response) => {
      response.resume();
      resolve(response.statusCode ?? 0);
    })
      .on('error', reject)
      .end();
  });
}

function open(origin: string, options: { autoPong?: boolean } = {}): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`, { origin, ...options });
    socket.once('open', () => resolve(socket));
    socket.once('error', reject);
  });
}

describe('server', () => {
  it('serves the pages and nothing else', async () => {
    expect(await status('/')).toBe(200);
    expect(await status('/index.html?x=1')).toBe(200);
    expect(await status('/../package.json')).toBe(404);
  });

  it('refuses a web page from elsewhere', async () => {
    await expect(open('http://example.test')).rejects.toThrow();
  });

  it('drops a phone that stops answering', async () => {
    const socket = await open(`http://127.0.0.1:${server.port}`, { autoPong: false });
    socket.send(JSON.stringify({ type: 'join', id: '1', name: 'Ana' }));
    await new Promise((resolve) => socket.once('close', resolve));
    expect(server.host.status().playerCount).toBe(1);
  });
});
