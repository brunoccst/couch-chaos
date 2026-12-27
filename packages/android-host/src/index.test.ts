import { definition } from '@couch-chaos/bad-answers/definition';
import { STARTER_PROMPTS } from '@couch-chaos/bad-answers';
import { describe, expect, it } from 'vitest';
import { createBridge, type ShellEvent, type ShellOutput } from './index.ts';

const games = [
  {
    id: 'bad-answers',
    path: '/games/bad-answers/1/',
    content: JSON.stringify(STARTER_PROMPTS),
  },
];

function start() {
  const bridge = createBridge(() => [definition]);
  let next = 0;
  const call = (event: ShellEvent) =>
    JSON.parse(
      bridge(
        JSON.stringify({
          event,
          now: 1000,
          secrets: Array.from({ length: 64 }, () => `s${(next += 1)}`),
        }),
      ),
    ) as ShellOutput;
  call({
    type: 'start',
    port: 8321,
    games,
  });
  return call;
}

const messages = (output: ShellOutput) =>
  output.actions.map((action) => ({ id: action.id, ...JSON.parse(action.message ?? '{}') }));

describe('Android bridge', () => {
  it('seats a phone and updates the shared screen', () => {
    const call = start();
    call({ type: 'interfaces', found: [{ name: 'wlan0', address: '192.168.1.20' }] });
    call({ type: 'connect', id: 'screen', local: true });
    const watched = call({ type: 'receive', id: 'screen', raw: '{"type":"watch"}' });
    expect(messages(watched)[0]?.view.joinUrl).toBe('http://192.168.1.20:8321/');

    call({ type: 'connect', id: 'phone', local: false });
    const joined = call({
      type: 'receive',
      id: 'phone',
      raw: JSON.stringify({ type: 'join', id: 'c1', name: 'Ana' }),
    });
    expect(joined.playerCount).toBe(1);
    expect(messages(joined).map((message) => [message.id, message.type])).toEqual([
      ['phone', 'seated'],
      ['screen', 'screen-view'],
      ['phone', 'player-view'],
    ]);
  });

  it('hands out each action once', () => {
    const call = start();
    call({ type: 'connect', id: 'screen', local: true });
    call({ type: 'receive', id: 'screen', raw: '{"type":"watch"}' });
    expect(call({ type: 'disconnect', id: 'nobody' }).actions).toEqual([]);
  });

  it('asks to be woken when a game has a deadline', () => {
    const call = start();
    call({ type: 'connect', id: 'screen', local: true });
    call({ type: 'receive', id: 'screen', raw: '{"type":"watch"}' });
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      call({ type: 'connect', id: name, local: false });
      call({ type: 'receive', id: name, raw: JSON.stringify({ type: 'join', id: name, name }) });
    }
    const started = call({
      type: 'receive',
      id: 'screen',
      raw: JSON.stringify({ type: 'start', id: 'go' }),
    });
    expect(started.wakeAt).toBeGreaterThan(1000);
    expect(call({ type: 'disconnect', id: 'nobody' }).wakeAt).toBeUndefined();
  });

  it('takes a prompt file, and says what is wrong with a bad one', () => {
    const call = start();
    const mine = JSON.stringify([{ id: 'mine', en: 'My prompt' }]);
    expect(call({ type: 'prompts', json: mine }).prompts).toEqual({ count: 1 });
    expect(call({ type: 'prompts', json: 'nonsense' }).prompts).toMatchObject({
      error: expect.stringContaining('not valid JSON'),
    });
    expect(call({ type: 'prompts', json: null }).prompts).toEqual({ count: 50 });
    expect(call({ type: 'disconnect', id: 'nobody' }).prompts).toBeUndefined();
  });

  it('carries a game over to a new engine', () => {
    const before = start();
    before({ type: 'interfaces', found: [{ name: 'wlan0', address: '192.168.1.20' }] });
    before({ type: 'connect', id: 'screen', local: true });
    before({ type: 'receive', id: 'screen', raw: '{"type":"watch"}' });
    for (const name of ['Ana', 'Ben', 'Cleo']) {
      before({ type: 'connect', id: name, local: false });
      before({ type: 'receive', id: name, raw: JSON.stringify({ type: 'join', id: name, name }) });
    }
    const send = (id: string, message: object) =>
      ({ type: 'receive', id, raw: JSON.stringify(message) }) as const;
    const started = before(send('screen', { type: 'start', id: 'go' }));
    const paused = before(send('screen', { type: 'pause', id: 'wait' }));

    const after = createBridge(() => [definition]);
    const call = (event: ShellEvent) =>
      JSON.parse(
        after(JSON.stringify({ event, now: 2000, secrets: Array(64).fill('spare') })),
      ) as ShellOutput;
    const restored = call({ type: 'start', port: 8321, games, snapshot: paused.snapshot });
    expect(restored.playerCount).toBe(3);
    expect(restored.actions).toEqual([]);
    expect(restored.snapshot).toBe(paused.snapshot);

    // The same connections go on, and the stopped clock starts again from where it was.
    const resumed = call(send('screen', { type: 'resume', id: 'on' }));
    expect(messages(resumed).map((message) => message.id)).toEqual([
      'screen',
      'Ana',
      'Ben',
      'Cleo',
    ]);
    expect(resumed.wakeAt).toBe(started.wakeAt! + 1000);
  });
});
