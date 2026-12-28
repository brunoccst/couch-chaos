import { createBadAnswers, STARTER_PROMPTS } from '@couch-chaos/bad-answers';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHost, type Host } from './index.ts';

let host: Host;
let inbox: Map<string, HostMessage[]>;
let closed: string[];

beforeEach(() => {
  let counter = 0;
  inbox = new Map();
  closed = [];
  host = createHost(
    {
      port: 8321,
      newSecret: () => `secret-${(counter += 1)}`,
      send: (id, message) => inbox.get(id)!.push(message),
      close: (id) => closed.push(id),
      now: () => 0,
      wakeAt: () => {},
    },
    { games: [{ module: createBadAnswers(STARTER_PROMPTS) }] },
  );
  host.setAddresses(['192.168.1.20', '172.20.0.1']);
});

function open(id: string, local = false): void {
  inbox.set(id, []);
  host.connect(id, { local });
}

function send(id: string, message: ClientMessage): void {
  host.receive(id, JSON.stringify(message));
}

function phone(id: string, name: string): void {
  open(id);
  send(id, { type: 'join', id: `join-${id}`, name });
}

function last<T extends HostMessage['type']>(id: string, type: T) {
  return inbox
    .get(id)!
    .filter((message): message is Extract<HostMessage, { type: T }> => message.type === type)
    .at(-1);
}

const lobby = () => last('screen', 'screen-view')!.view;
const token = (id: string) => last(id, 'seated')!.token;

beforeEach(() => {
  open('screen', true);
  send('screen', { type: 'watch' });
});

describe('lobby', () => {
  it('shows players on the screen as they join', () => {
    phone('a', 'Ana');
    phone('b', 'Ben');
    expect(lobby().players.map((player) => player.name)).toEqual(['Ana', 'Ben']);
    expect(last('a', 'player-view')!.view).toMatchObject({
      phase: 'lobby',
      name: 'Ana',
      seat: 0,
      playerCount: 2,
    });
  });

  it('never sends one phone another phone’s secrets', () => {
    phone('a', 'Ana');
    phone('b', 'Ben');
    expect(JSON.stringify(inbox.get('b'))).not.toContain(token('a'));
    expect(JSON.stringify(inbox.get('screen'))).not.toContain(token('a'));
  });

  it('refuses a duplicate name with a suggestion', () => {
    phone('a', 'Ana');
    phone('b', 'ana');
    expect(last('b', 'error')).toMatchObject({ code: 'name-taken', suggestion: 'ana 2' });
    expect(lobby().players).toHaveLength(1);
  });

  it('counts a repeated join only once, even from a new connection', () => {
    phone('a', 'Ana');
    send('a', { type: 'join', id: 'join-a', name: 'Ana' });
    host.disconnect('a');
    open('a2');
    send('a2', { type: 'join', id: 'join-a', name: 'Ana' });
    expect(lobby().players).toEqual([expect.objectContaining({ name: 'Ana', connected: true })]);
    expect(token('a2')).toBe(token('a'));
  });
});

describe('rejoining', () => {
  it('marks a lost phone as away and restores it with its token', () => {
    phone('a', 'Ana');
    host.disconnect('a');
    expect(lobby().players[0]).toMatchObject({ name: 'Ana', connected: false });

    open('a2');
    send('a2', { type: 'rejoin', id: 'r', token: token('a') });
    expect(lobby().players[0]).toMatchObject({ name: 'Ana', connected: true });
  });

  it('keeps the player connected when a stale connection closes late', () => {
    phone('a', 'Ana');
    open('a2');
    send('a2', { type: 'rejoin', id: 'r', token: token('a') });
    expect(last('a', 'replaced')).toBeDefined();
    expect(closed).toEqual(['a']);

    host.disconnect('a');
    expect(lobby().players[0]!.connected).toBe(true);
  });

  it('restores a seat by name after the token is lost', () => {
    phone('a', 'Ana');
    host.disconnect('a');
    phone('a2', 'ana');
    expect(last('a2', 'error')).toMatchObject({ code: 'name-away' });

    send('a2', { type: 'claim', id: 'c', name: 'ana' });
    expect(token('a2')).not.toBe(token('a'));
    expect(lobby().players).toEqual([expect.objectContaining({ name: 'Ana', connected: true })]);
  });

  it('rejects a token from another run of the host', () => {
    open('a');
    send('a', { type: 'rejoin', id: 'r', token: 'from-yesterday' });
    expect(last('a', 'error')).toMatchObject({ code: 'unknown-player' });
  });
});

describe('screens', () => {
  it('gives the join address as a URL and lets the host choose another', () => {
    expect(lobby().joinUrl).toBe('http://192.168.1.20:8321/');
    send('screen', { type: 'select-address', id: '1', address: '172.20.0.1' });
    expect(lobby().joinUrl).toBe('http://172.20.0.1:8321/');
  });

  it('ignores an address the host does not have', () => {
    send('screen', { type: 'select-address', id: '1', address: '203.0.113.9' });
    expect(lobby().selectedAddress).toBe('192.168.1.20');
  });

  it('falls back when the chosen address disappears', () => {
    send('screen', { type: 'select-address', id: '1', address: '172.20.0.1' });
    host.setAddresses(['192.168.1.20']);
    expect(lobby().joinUrl).toBe('http://192.168.1.20:8321/');
    host.setAddresses([]);
    expect(lobby().joinUrl).toBeNull();
  });

  it('keeps a screen on another device view-only', () => {
    open('tv');
    send('tv', { type: 'watch' });
    send('tv', { type: 'set-language', id: '1', language: 'de' });
    expect(last('tv', 'error')).toMatchObject({ code: 'not-allowed' });
    expect(last('tv', 'screen-view')!.view).toMatchObject({ canControl: false, addresses: [] });
    expect(lobby().language).toBe('en');
  });

  it('does not let a phone without the remote control the game', () => {
    phone('a', 'Ana');
    phone('b', 'Ben');
    send('b', { type: 'set-language', id: '1', language: 'de' });
    expect(last('b', 'error')).toMatchObject({ code: 'not-allowed' });
    expect(lobby().language).toBe('en');
  });
});
