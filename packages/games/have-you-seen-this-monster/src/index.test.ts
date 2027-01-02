/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { decodeDrawing, LANGUAGES } from '@couch-chaos/core';
import { createHost, type Host } from '@couch-chaos/host-runtime';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import json from '../../../../content/have-you-seen-this-monster/monsters.json' with { type: 'json' };
import { definition } from './definition.ts';
import {
  createMonster,
  drawingsOf,
  outlines,
  parseContent,
  PARTS,
  sew,
  shape,
  SUSPECTS,
  unlikeness,
  VARIANTS,
  type Monster,
  type PlayerGame,
  type ScreenGame,
} from './index.ts';

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

const names = parseContent(JSON.stringify(json));

function setUp(players: string[]) {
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
    { games: [{ module: createMonster(names) }] },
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
  for (const name of players) {
    open(name);
    send(name, { type: 'join', name });
  }

  const screen = () => last('screen', 'screen-view').view;
  const game = () => screen().game as ScreenGame;
  const phone = (name: string) => last(name, 'player-view').view.game as PlayerGame;
  const act = (name: string, action: Record<string, unknown>) =>
    send(name, { type: 'game', command: { turn: phone(name).turn, ...action } });
  const pass = () => {
    expect(due, 'a timer is running').not.toBeNull();
    now = due!;
    due = null;
    used = 0;
    host.wake();
  };
  const scores = () => screen().standings.map((s) => s.score);
  const start = () => {
    send('screen', { type: 'start' });
    send('screen', { type: 'skip', turn: screen().turn });
  };
  const finder = () => players.find((name) => phone(name).finder)!;
  const artists = () => players.filter((name) => !phone(name).finder);
  return { game, screen, phone, act, pass, scores, start, finder, artists };
}

/** Each artist copies what they were shown. Returns the monster. */
function draw(t: ReturnType<typeof setUp>): Monster {
  t.pass();
  expect(t.game().stage).toBe('look');
  const monster = t.phone(t.artists()[0]!).monster!;
  t.pass();
  expect(t.game().stage).toBe('draw');
  for (const name of t.artists()) {
    for (let part = t.phone(name).part; part; part = t.phone(name).part) {
      t.act(name, { kind: 'part', part, from: 0, text: shape(part, monster[part]!) });
      t.act(name, { kind: 'done', part });
    }
  }
  expect(t.game().stage).toBe('guess');
  return monster;
}

const suspectLike = (t: ReturnType<typeof setUp>, monster: Monster) =>
  t.game().suspects.findIndex((other) => JSON.stringify(other) === JSON.stringify(monster));

describe('a search', () => {
  it.each([
    [3, 4],
    [4, 4],
    [5, 4],
    [6, 5],
    [8, 7],
  ])('gives %i players %i parts', (count, parts) => {
    const players = ['Ana', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gil', 'Hal'].slice(0, count);
    const t = setUp(players);
    t.start();
    expect(t.game().parts).toHaveLength(parts);
    expect(t.game().total).toBe(count);
    const given = t.artists().flatMap((name) => t.phone(name).jobs);
    expect([...given].sort()).toEqual([...t.game().parts].sort());
    expect(t.artists().every((name) => t.phone(name).jobs.length > 0)).toBe(true);
  });

  it('never shows the monster to the one who searches, or on the shared screen', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    const searcher = t.finder();
    t.pass();
    expect(t.phone(searcher).monster).toBeNull();
    expect(t.game().suspects).toEqual([]);
    expect(t.phone(t.artists()[0]!).monster).not.toBeNull();
    t.pass();
    for (const name of t.artists()) expect(t.phone(name).monster).toBeNull();
  });

  it('lines up six different monsters, the missing one among them', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gil', 'Hal']);
    t.start();
    const monster = draw(t);
    const suspects = t.game().suspects;
    expect(new Set(suspects.map((each) => JSON.stringify(each))).size).toBe(SUSPECTS);
    expect(
      suspects.filter((each) => JSON.stringify(each) === JSON.stringify(monster)),
    ).toHaveLength(1);
    // Every drawing is wrong somewhere, so none is there for nothing.
    for (const part of t.game().parts) {
      expect(new Set(suspects.map((each) => each[part])).size, part).toBeGreaterThan(1);
    }
  });

  it('pays everyone when the monster is found, and nobody when it is not', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    let monster = draw(t);
    t.act(t.finder(), { kind: 'pick', suspect: suspectLike(t, monster) });
    expect(t.game().result).toMatchObject({ found: true });
    expect(t.scores()).toEqual([100, 100, 100]);
    t.pass();
    monster = draw(t);
    const searcher = t.finder();
    t.act(searcher, { kind: 'pick', suspect: (suspectLike(t, monster) + 1) % SUSPECTS });
    expect(t.game().result).toMatchObject({ found: false });
    expect(t.scores()).toEqual([100, 100, 100]);
  });

  it('lets everyone search once and ends with all the cases', () => {
    const players = ['Ana', 'Ben', 'Cleo', 'Dev'];
    const t = setUp(players);
    t.start();
    const searched = new Set<string>();
    for (let i = 0; i < players.length; i += 1) {
      searched.add(t.finder());
      draw(t);
      t.pass();
      expect(t.game().result).toMatchObject({ pick: null, found: false });
      t.pass();
    }
    expect(searched.size).toBe(players.length);
    expect(t.game().stage).toBe('together');
    expect(t.game().cases).toHaveLength(players.length);
    t.pass();
    expect(t.screen().phase).toBe('final');
  });

  it('only takes a drawing of a part from the artist it was given to', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.pass();
    t.pass();
    const [one, two] = t.artists();
    const part = t.phone(two!).part!;
    t.act(one!, { kind: 'part', part, from: 0, text: '.AAAA' });
    t.act(t.finder(), { kind: 'part', part, from: 0, text: '.AAAA' });
    expect(t.phone(two!).drawing).toBe('');
  });
});

describe('the parts', () => {
  const all = (variant: number) =>
    Object.fromEntries(PARTS.map((part) => [part, variant])) as Monster;

  it('can all be drawn, and differ from one another', () => {
    for (const part of PARTS) {
      const drawn = Array.from({ length: VARIANTS }, (_, i) => shape(part, i));
      expect(new Set(drawn).size).toBe(VARIANTS);
      for (const drawing of [...drawn, ...outlines(part)]) {
        expect(decodeDrawing(drawing).length, part).toBeGreaterThan(0);
      }
      expect(outlines(part)).toHaveLength(3);
    }
  });

  it('are sewn into one picture, with a gap for what nobody drew', () => {
    const picture = sew(drawingsOf(all(0)), PARTS);
    for (const part of PARTS) expect(picture).toContain(`data-part="${part}"`);
    expect(sew({}, ['head'])).toContain('data-missing="head"');
    expect(picture).not.toContain('NaN');
  });

  it('lets a bot tell which of two it sees', () => {
    for (let i = 0; i < VARIANTS; i += 1) {
      const scores = Array.from({ length: VARIANTS }, (_, j) =>
        unlikeness(drawingsOf(all(i)), all(j)),
      );
      expect(scores.indexOf(Math.min(...scores))).toBe(i);
    }
  });
});

describe('the names that come with the game', () => {
  it('are there in every language, without repeats', () => {
    for (const language of LANGUAGES) {
      const list = names.map((name) => name[language]);
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it('can be replaced by the host', () => {
    const loaded = definition.create(JSON.stringify(json));
    expect(loaded.useContent('{"monsters":[]}')).toHaveProperty('error');
    expect(loaded.useContent(null)).toEqual({ count: names.length });
  });
});
