/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { createHost, type Host } from '@couch-chaos/host-runtime';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import json from '../../../../content/couch-court/cases.json' with { type: 'json' };
import { definition } from './definition.ts';
import { createCourt, parseContent, type PlayerGame, type ScreenGame } from './index.ts';

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

const content = parseContent(JSON.stringify(json));

function setUp(names: string[]) {
  let secrets = 0;
  let used = 0;
  let now = 1000;
  let due: number | null = null;
  let command = 0;
  const inbox = new Map<string, HostMessage[]>();
  const host: Host = createHost(
    {
      port: 8321,
      // A real host hands out only 64 for each event.
      newSecret: () => {
        if ((used += 1) > 64) throw new Error('too many random numbers for one event');
        return `secret-${(secrets += 1)}`;
      },
      send: (id, message) => inbox.get(id)!.push(message),
      close: () => {},
      now: () => now,
      wakeAt: (time) => (due = time),
    },
    { games: [{ module: createCourt(content) }] },
  );
  const open = (id: string, local = false) => {
    inbox.set(id, []);
    host.connect(id, { local });
  };
  const send = (from: string, message: Without<Exclude<ClientMessage, { type: 'watch' }>>) =>
    host.receive(from, ((used = 0), JSON.stringify({ ...message, id: `c${(command += 1)}` })));
  const last = <T extends HostMessage['type']>(id: string, type: T) =>
    inbox
      .get(id)!
      .filter((message): message is Extract<HostMessage, { type: T }> => message.type === type)
      .at(-1)!;

  open('screen', true);
  host.receive('screen', JSON.stringify({ type: 'watch' }));
  for (const name of names) {
    open(name);
    send(name, { type: 'join', name });
  }

  const screen = () => last('screen', 'screen-view').view;
  const game = () => screen().game as ScreenGame;
  const phone = (name: string) => last(name, 'player-view').view.game as PlayerGame;
  const act = (name: string, action: Record<string, unknown>) =>
    send(name, { type: 'game', command: { trial: game().trial, ...action } });
  const skip = () => send('screen', { type: 'skip', turn: screen().turn });
  const pass = () => {
    expect(due, 'a timer is running').not.toBeNull();
    now = due!;
    due = null;
    used = 0;
    host.wake();
  };
  const idOf = (name: string) => screen().players.find((player) => player.name === name)!.id;
  const nameOf = (id: string) => screen().players.find((player) => player.id === id)!.name;
  const scores = () => Object.fromEntries(screen().standings.map((s) => [s.name, s.score]));
  const start = () => {
    send('screen', { type: 'start' });
    skip();
  };
  return { send, screen, game, phone, act, skip, pass, idOf, nameOf, scores, start };
}

/** The names of the two lawyers and of everyone else. */
function court(t: ReturnType<typeof setUp>, names: string[]) {
  const accuser = t.nameOf(t.game().lawyers.prosecution);
  const defender = t.nameOf(t.game().lawyers.defence);
  return { accuser, defender, jury: names.filter((n) => n !== accuser && n !== defender) };
}

describe('a trial', () => {
  it('deals the jury’s objects, hears both sides and pays by the votes', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'];
    const t = setUp(names);
    t.start();
    expect(t.game().stage).toBe('evidence');
    expect(t.game().trials).toBe(3);
    const { accuser, defender, jury } = court(t, names);
    // A lawyer adds nothing to the evidence.
    t.act(accuser, { kind: 'object', text: 'mine' });
    expect(t.game().done).toEqual([]);
    jury.forEach((name) => t.act(name, { kind: 'object', text: `hat of ${name}` }));

    expect(t.game().stage).toBe('prepare');
    const mine = t.phone(accuser).evidence;
    const theirs = t.phone(defender).evidence;
    expect(mine).toHaveLength(3);
    expect(theirs).toHaveLength(3);
    expect(t.phone(jury[0]!).evidence).toEqual([]);
    expect(t.game().desk.prosecution).toEqual([]);
    t.pass();

    t.act(defender, { kind: 'present', objectId: theirs[0]!.id });
    expect(t.game().desk.defence).toEqual([]);
    t.act(accuser, { kind: 'present', objectId: mine[0]!.id });
    expect(t.game().desk.prosecution).toEqual([
      { id: mine[0]!.id, text: mine[0]!.text, author: null },
    ]);
    t.act(accuser, { kind: 'rest' });
    expect(t.game().stage).toBe('defence');
    t.pass();

    t.act(accuser, { kind: 'vote', side: 'prosecution' });
    t.act(jury[0]!, { kind: 'vote', side: 'prosecution' });
    t.act(jury[1]!, { kind: 'vote', side: 'prosecution' });
    t.act(jury[2]!, { kind: 'vote', side: 'defence' });
    expect(t.game().stage).toBe('verdict');
    expect(t.game().winner).toBe('prosecution');
    expect(t.scores()[accuser]).toBe(200);
    expect(t.scores()[defender]).toBe(100);
    t.pass();

    expect(t.phone(accuser).picks).toBe(true);
    expect(t.phone(defender).picks).toBe(false);
    const written = t.phone(accuser).evidence.find((object) => object.text.startsWith('hat of '))!;
    t.act(accuser, { kind: 'exhibit', objectId: written.id });
    const author = written.text.slice('hat of '.length);
    expect(t.scores()[author]).toBe(100);
    expect(t.game().exhibit!.author).toBe(t.idOf(author));
    t.pass();
    expect(t.game().trial).toBe(2);
  });

  it.each([
    [3, 1, 2],
    [4, 1, 2],
    [8, 1, 4],
    [5, 2, 5],
  ])('makes each of %i players a lawyer %i times, in %i trials', (count, turns, trials) => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Hal'].slice(0, count);
    const t = setUp(names);
    t.send('screen', { type: 'set-rounds', rounds: turns });
    t.start();
    const stood = new Map(names.map((name) => [name, 0]));
    let held = 0;
    while (t.screen().phase === 'playing') {
      expect(t.game().trial).toBe((held += 1));
      expect(t.game().trials).toBe(trials);
      const { accuser, defender } = court(t, names);
      expect(accuser).not.toBe(defender);
      for (const name of [accuser, defender]) stood.set(name, stood.get(name)! + 1);
      const trial = t.game().trial;
      while (t.screen().phase === 'playing' && t.game().trial === trial) t.pass();
    }
    expect(held).toBe(trials);
    for (const times of stood.values()) expect(times).toBeGreaterThanOrEqual(turns);
  });

  it('starts again if a lawyer is removed', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'];
    const t = setUp(names);
    t.start();
    const { accuser } = court(t, names);
    t.send('screen', { type: 'remove-player', playerId: t.idOf(accuser) });
    expect(t.game().trial).toBe(2);
    expect(t.game().stage).toBe('evidence');
  });
});

describe('the cases that come with the game', () => {
  it('are 50 charges and 60 objects, all different, and a bad file is refused', () => {
    expect(content.charges).toHaveLength(50);
    expect(content.objects).toHaveLength(60);
    for (const language of ['en', 'de', 'pt-BR'] as const) {
      expect(new Set(content.charges.map((c) => c[language])).size).toBe(50);
      expect(new Set(content.objects.map((o) => o[language].toLowerCase())).size).toBe(60);
    }
    const loaded = definition.create(JSON.stringify(json));
    expect(loaded.useContent('{}')).toEqual({ error: expect.stringContaining('charges') });
    expect(loaded.useContent(null)).toEqual({ count: 50 });
  });
});

describe('objects to suggest', () => {
  it('offers each juror different objects and none to a lawyer', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'];
    const t = setUp(names);
    t.start();
    const { accuser, defender, jury } = court(t, names);
    expect(t.phone(accuser).ideas).toEqual([]);
    expect(t.phone(defender).ideas).toEqual([]);
    const lists = jury.map((name) => t.phone(name).ideas);
    for (const list of lists) expect(list).toHaveLength(3);
    expect(new Set(lists.flat()).size).toBe(9);
    t.act(jury[0]!, { kind: 'object', text: lists[0]![0]! });
    expect(t.phone(jury[0]!).ideas).toEqual([]);
  });
});

describe('lines to say', () => {
  it('gives each lawyer different ones, before and while speaking, and nobody else', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'];
    const t = setUp(names);
    t.start();
    const { accuser, defender, jury } = court(t, names);
    expect(t.phone(accuser).lines).toEqual([]);
    jury.forEach((name) => t.act(name, { kind: 'object', text: `hat of ${name}` }));
    const mine = t.phone(accuser).lines;
    const theirs = t.phone(defender).lines;
    expect(new Set([...mine, ...theirs]).size).toBe(6);
    expect(t.phone(jury[0]!).lines).toEqual([]);
    t.skip();
    expect(t.phone(accuser).lines).toEqual(mine);
    expect(t.phone(defender).lines).toEqual([]);
    expect(JSON.stringify(t.screen())).not.toContain(mine[0]!);
  });
});
