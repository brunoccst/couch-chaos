import { describe, expect, it } from 'vitest';
import { createBridge, type ShellEvent, type ShellOutput } from './index.ts';

function start() {
  const bridge = createBridge();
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
  call({ type: 'start', port: 8321 });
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
});
