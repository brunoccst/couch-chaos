/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { createHost, type Host } from '@couch-chaos/host-runtime';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import json from '../../../../content/nobody-leaves-the-attic/stories.json' with { type: 'json' };
import { definition } from './definition.ts';
import { createAttic, parseContent, type PlayerGame, type ScreenGame } from './index.ts';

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
    { games: [{ module: createAttic(content) }] },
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
    send(name, { type: 'game', command: { chapter: game().chapter, ...action } });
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
  /** Votes for the line that starts with `text`. */
  const vote = (name: string, text: string) =>
    act(name, {
      kind: 'vote',
      lineId: phone(name).choices.find((choice) => choice.text.startsWith(text))!.id,
    });
  return { send, screen, game, phone, act, skip, pass, idOf, nameOf, scores, start, vote };
}

/** Everyone writes their name and the word, and everyone votes for the first name they can. */
function chapter(t: ReturnType<typeof setUp>, names: string[], favourite: string): void {
  const second = names.find((name) => name !== favourite)!;
  for (const name of names) {
    t.act(name, { kind: 'line', text: `${name} ${t.game().word ?? ''}` });
  }
  expect(t.game().stage).toBe('vote');
  for (const name of names) t.vote(name, name === favourite ? second : favourite);
  expect(t.game().stage).toBe('result');
}

describe('a game', () => {
  it('catches a player, lets ghosts choose a word and brings one back', () => {
    const names = ['Ana', 'Ben', 'Cleo'];
    const t = setUp(names);
    t.start();
    expect(t.game().stage).toBe('write');
    expect(t.game().word).toBeNull();

    chapter(t, names, 'Ana');
    expect(t.scores()).toEqual({ Ana: 200, Ben: 100, Cleo: 0 });
    t.pass();
    expect(t.game().stage).toBe('catch');
    expect(t.phone('Ana').targets.map((target) => target.name)).toEqual(['Ben', 'Cleo']);
    expect(t.phone('Ben').targets).toEqual([]);
    t.act('Ben', { kind: 'catch', playerId: t.idOf('Cleo') });
    expect(t.game().stage).toBe('catch');
    t.act('Ana', { kind: 'catch', playerId: t.idOf('Cleo') });
    expect(t.game().ghosts).toEqual([t.idOf('Cleo')]);
    t.pass();

    expect(t.game().stage).toBe('haunt');
    expect(t.phone('Ana').wordChoices).toEqual([]);
    const word = t.phone('Cleo').wordChoices[1]!;
    t.act('Cleo', { kind: 'word', word });
    expect(t.game().stage).toBe('write');
    expect(t.game().word).toBe(word);

    t.act('Ana', { kind: 'line', text: 'no such thing' });
    expect(t.phone('Ana').refused).toBe(true);
    expect(t.phone('Ana').answer).toBeNull();
    // The ghost needs no word, wins and returns without catching anyone.
    t.act('Cleo', { kind: 'line', text: 'Cleo is back' });
    t.act('Ana', { kind: 'line', text: `Ana ${word.toUpperCase()}` });
    t.act('Ben', { kind: 'line', text: `Ben ${word}` });
    t.vote('Ana', 'Cleo');
    t.vote('Ben', 'Cleo');
    t.vote('Cleo', 'Ana');
    expect(t.game().revived).toBe(t.idOf('Cleo'));
    expect(t.game().ghosts).toEqual([]);
    t.pass();
    expect(t.game().chapter).toBe(3);
    expect(t.game().stage).toBe('write');
  });

  it('plays the whole story back and pays the survivors', () => {
    const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Hal'];
    const t = setUp(names);
    t.start();
    for (let number = 1; number <= 5; number += 1) {
      if (t.game().stage === 'haunt') t.pass();
      expect(t.game().chapter).toBe(number);
      chapter(t, names, 'Ana');
      t.pass();
      if (t.game().stage === 'catch') {
        t.pass();
        t.pass();
      }
    }
    expect(t.game().stage).toBe('story');
    expect(t.game().story).toHaveLength(0);
    const caught = t.game().ghosts.length;
    expect(caught).toBe(5);
    const survivors = names.filter((name) => !t.game().ghosts.includes(t.idOf(name)));
    // Seven votes a chapter for Ana and one for Ben, then 200 for being alive.
    expect(t.scores()['Ana']).toBe(3500 + 200);
    expect(survivors).toHaveLength(3);
    for (let step = 0; step < 5; step += 1) t.pass();
    expect(t.game().story).toHaveLength(5);
    t.pass();
    expect(t.screen().phase).toBe('final');
  });

  it('keeps the lines and their authors from the phones until the votes are in', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.act('Ana', { kind: 'line', text: 'secret one' });
    expect(JSON.stringify(t.phone('Ben'))).not.toContain('secret one');
    expect(JSON.stringify(t.game())).not.toContain('secret one');
    t.act('Ben', { kind: 'draft', text: 'half typed' });
    t.pass();
    expect(t.game().stage).toBe('vote');
    expect(
      t
        .game()
        .lines.map((line) => line.text)
        .sort(),
    ).toEqual(['half typed', 'secret one']);
    expect(t.game().lines.every((line) => line.result === null)).toBe(true);
  });

  it('moves on when nobody does anything', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.send('screen', { type: 'set-rounds', rounds: 3 });
    t.start();
    for (let i = 0; i < 20 && t.screen().phase === 'playing'; i += 1) t.pass();
    expect(t.screen().phase).toBe('final');
  });

  it('survives a removed player', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dan']);
    t.start();
    for (const name of ['Ana', 'Ben', 'Cleo', 'Dan']) t.act(name, { kind: 'line', text: name });
    t.vote('Ana', 'Dan');
    t.send('screen', { type: 'remove-player', playerId: t.idOf('Dan') });
    expect(t.game().lines).toHaveLength(3);
    expect(t.phone('Ana').vote).toBeNull();
  });
});

describe('the stories that come with the game', () => {
  it('are 12 openings and 60 words, all different, and a bad file is refused', () => {
    expect(content.openings).toHaveLength(12);
    expect(content.words).toHaveLength(60);
    for (const language of ['en', 'de', 'pt-BR'] as const) {
      expect(new Set(content.words.map((word) => word[language].toLowerCase())).size).toBe(60);
      expect(new Set(content.openings.map((o) => o[language].opening)).size).toBe(12);
    }
    const loaded = definition.create(JSON.stringify(json));
    expect(loaded.useContent('{}')).toEqual({ error: expect.stringContaining('openings') });
    expect(loaded.useContent(null)).toEqual({ count: 12 });
  });
});

describe('lines to suggest', () => {
  it('offers different lines, and puts the ghosts’ word into those of the living', () => {
    const names = ['Ana', 'Ben', 'Cleo'];
    const t = setUp(names);
    t.start();
    const lists = names.map((name) => t.phone(name).ideas);
    for (const list of lists) expect(list).toHaveLength(3);
    expect(new Set(lists.flat()).size).toBe(9);

    chapter(t, names, 'Ana');
    t.pass();
    t.act('Ben', { kind: 'catch', playerId: t.idOf('Cleo') });
    t.act('Ana', { kind: 'catch', playerId: t.idOf('Cleo') });
    t.pass();
    t.act('Cleo', { kind: 'word', word: t.phone('Cleo').wordChoices[0]! });
    const word = t.game().word!;
    expect(t.game().stage).toBe('write');
    expect(t.phone('Ana').ideas).toHaveLength(3);
    for (const idea of t.phone('Ana').ideas) expect(idea).toContain(word);
    for (const idea of t.phone('Cleo').ideas) expect(idea).not.toContain(word);
  });
});
