/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { createHost, type Host } from '@couch-chaos/host-runtime';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import json from '../../../../content/i-saw-everything/parade.json' with { type: 'json' };
import { FIGURE_IDS, HAT_IDS, OBJECT_IDS } from '../ui/art/walkers.ts';
import { definition } from './definition.ts';
import {
  ASKS,
  createParade,
  GOOSE,
  parseContent,
  WALKERS,
  type PlayerGame,
  type ScreenGame,
  type Walker,
} from './index.ts';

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
    { games: [{ module: createParade(content) }] },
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
    send(name, { type: 'game', command: { turn: phone(name).turn, ...action } });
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

/** Watches the parade and returns it. */
function watch(t: ReturnType<typeof setUp>): Walker[] {
  t.pass();
  expect(t.game().stage).toBe('parade');
  const parade = t.game().parade;
  t.pass();
  return parade;
}

/** What the right answer must be, from what the screen showed. */
function truthOf(t: ReturnType<typeof setUp>, parade: Walker[]): string {
  const { ask, about } = t.game().question!;
  const field = { figures: 'figure', hats: 'hat', objects: 'object' } as const;
  const kind = ASKS[ask].about;
  const id = content[kind].find((item) => item.en === about)!.id;
  const at = parade.findIndex((walker) => walker[field[kind]] === id);
  return ask === 'behind' ? parade[at + 1]!.figure : parade[at]![field[ASKS[ask].answers]];
}

const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva'];

describe('a parade', () => {
  it('has six different walkers and the goose, and is gone when the questions start', () => {
    const t = setUp(names);
    t.start();
    for (let round = 1; round <= 3; round += 1) {
      const parade = watch(t);
      expect(parade).toHaveLength(WALKERS);
      for (const part of ['figure', 'hat', 'object'] as const) {
        expect(new Set(parade.map((walker) => walker[part])).size).toBe(WALKERS);
      }
      expect(parade.map((walker) => walker.figure)).toContain(GOOSE);
      expect(t.game().parade).toEqual([]);
      for (let question = 0; question < 3; question += 1) {
        const truth = truthOf(t, parade);
        expect(t.game().answers).toHaveLength(4);
        expect(t.game().answers.map((answer) => answer.id)).toContain(truth);
        expect(t.game().result).toBeNull();
        t.pass();
        t.pass();
        expect(t.game().result!.truth).toBe(truth);
        t.pass();
      }
    }
    expect(t.screen().phase).toBe('final');
  });

  it('tells only the witness, shows the claim and pays for right answers and for fooling', () => {
    const t = setUp(names);
    t.start();
    const parade = watch(t);
    const witness = t.nameOf(t.game().witness!);
    const others = names.filter((name) => name !== witness);
    const truth = truthOf(t, parade);
    const lie = t.game().answers.find((answer) => answer.id !== truth)!.id;
    expect(t.phone(witness).truth).toBe(truth);
    for (const name of others) expect(t.phone(name).truth).toBeNull();
    t.act(others[0]!, { kind: 'claim', answer: truth });
    expect(t.game().stage).toBe('testify');
    t.act(witness, { kind: 'claim', answer: lie });
    expect(t.game().claim).toBe(lie);

    t.act(witness, { kind: 'pick', answer: truth });
    expect(t.game().done).toEqual([]);
    t.act(others[0]!, { kind: 'pick', answer: truth });
    for (const name of others.slice(1)) t.act(name, { kind: 'pick', answer: lie });
    expect(t.game().stage).toBe('reveal');
    expect(t.game().result!.witnessPoints).toBe(150);
    expect(t.scores()[witness]).toBe(150);
    expect(t.scores()[others[0]!]).toBe(100);
    t.pass();
    expect(t.nameOf(t.game().witness!)).not.toBe(witness);
  });

  it('makes everyone the witness in turn', () => {
    const t = setUp(names);
    t.start();
    const stood: string[] = [];
    for (let question = 0; question < 5; question += 1) {
      if (t.game().stage === 'ready') watch(t);
      stood.push(t.game().witness!);
      t.pass();
      t.pass();
      t.pass();
    }
    expect(new Set(stood).size).toBe(5);
  });

  it('carries on when the witness is removed', () => {
    const t = setUp(names);
    t.start();
    watch(t);
    t.send('screen', { type: 'remove-player', playerId: t.game().witness! });
    expect(t.game().witness).toBeNull();
    t.pass();
    t.pass();
    expect(t.game().result!.witnessPoints).toBe(0);
  });
});

describe('the parade that comes with the game', () => {
  it('has a drawing for every name, and a bad file is refused', () => {
    const ids = (kind: keyof typeof content) => content[kind].map((item) => item.id);
    expect(ids('figures')).toEqual(FIGURE_IDS);
    expect(ids('hats')).toEqual(HAT_IDS);
    expect(ids('objects')).toEqual(OBJECT_IDS);
    for (const language of ['en', 'de', 'pt-BR'] as const) {
      for (const list of Object.values(content)) {
        expect(new Set(list.map((item) => item[language])).size).toBe(list.length);
      }
    }
    const loaded = definition.create(JSON.stringify(json));
    expect(loaded.useContent('{}')).toEqual({ error: expect.stringContaining('figures') });
    expect(loaded.useContent(null)).toEqual({ count: 16 });
  });
});

describe('lines to say', () => {
  it('gives them to the witness alone, until the reveal', () => {
    const t = setUp(names);
    t.start();
    watch(t);
    const witness = t.nameOf(t.game().witness!);
    const juror = names.find((name) => name !== witness)!;
    const lines = t.phone(witness).lines;
    expect(lines).toHaveLength(3);
    expect(t.phone(juror).lines).toEqual([]);
    expect(JSON.stringify(t.screen())).not.toContain(lines[0]!);
    t.skip();
    expect(t.phone(witness).lines).toEqual(lines);
    t.skip();
    expect(t.phone(witness).lines).toEqual([]);
  });
});
