import { describe, expect, it } from 'vitest';
import { createBridge, type ShellEvent, type ShellOutput } from './index.ts';

function start() {
  const bridge = createBridge();
  let next = 0;
  const call = (event: ShellEvent) =>
    JSON.parse(
      bridge(JSON.stringify({ event, secrets: [`s${(next += 1)}`, `t${next}`] })),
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
});
