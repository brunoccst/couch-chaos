/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { createHost, type Host } from '@couch-chaos/host-runtime';
import { MAX_MESSAGE_LENGTH, type ClientMessage, type HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import content from '../../../../content/thats-not-a-horse/prompts.json' with { type: 'json' };
import { definition } from './definition.ts';
import {
  createThatsNotAHorse,
  decodeDrawing,
  encodePoint,
  MAX_DRAWING_LENGTH,
  MAX_PART_LENGTH,
  parsePrompts,
  SIZE,
  THICK,
  THIN,
  type PlayerGame,
  type Prompt,
  type ScreenGame,
} from './index.ts';

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

const prompts: Prompt[] = Array.from({ length: 60 }, (_, i) => {
  const text = (language: string) => ({
    prompt: `${language}thing${i}x`,
    decoys: ['alpha', 'bravo', 'charlie', 'delta'].map((word) => `${language}${word}${i}`),
  });
  return { id: `p${i}`, en: text('en'), de: text('de'), 'pt-BR': text('pt') };
});

const lies = ['rope', 'mud', 'hats', 'fog', 'tin', 'oil', 'wax', 'ink'];
const NAMES = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Hal'];

const line = (tip = THIN) => tip + encodePoint(10, 20) + encodePoint(300, 4000);

function setUp(names: string[], module = createThatsNotAHorse(prompts)) {
  let secrets = 0;
  let now = 1000;
  let due: number | null = null;
  let command = 0;
  const inbox = new Map<string, HostMessage[]>();
  const host: Host = createHost(
    {
      port: 8321,
      newSecret: () => `secret-${(secrets += 1)}`,
      send: (id, message) => inbox.get(id)!.push(message),
      close: () => {},
      now: () => now,
      wakeAt: (time) => (due = time),
    },
    { games: [{ module }] },
  );
  const open = (id: string, local = false) => {
    inbox.set(id, []);
    host.connect(id, { local });
  };
  const send = (from: string, message: Without<Exclude<ClientMessage, { type: 'watch' }>>) => {
    const raw = JSON.stringify({ ...message, id: `c${(command += 1)}` });
    expect(raw.length).toBeLessThanOrEqual(MAX_MESSAGE_LENGTH);
    host.receive(from, raw);
  };
  const join = (name: string) => {
    open(name);
    send(name, { type: 'join', name });
  };
  const last = <T extends HostMessage['type']>(id: string, type: T) =>
    inbox
      .get(id)!
      .filter((message): message is Extract<HostMessage, { type: T }> => message.type === type)
      .at(-1)!;

  open('screen', true);
  host.receive('screen', JSON.stringify({ type: 'watch' }));
  names.forEach(join);

  const screen = () => last('screen', 'screen-view').view;
  const game = () => screen().game as ScreenGame;
  const phone = (name: string) => last(name, 'player-view').view.game as PlayerGame;
  const act = (name: string, action: Record<string, unknown>) =>
    send(name, { type: 'game', command: { turn: game().turn, ...action } });
  const skip = () => send('screen', { type: 'skip', turn: screen().turn });
  const pass = () => {
    expect(due, 'a timer is running').not.toBeNull();
    now = due!;
    due = null;
    host.wake();
  };
  const idOf = (name: string) => screen().players.find((player) => player.name === name)!.id;
  const nameOf = (id: string) => screen().players.find((player) => player.id === id)!.name;
  const scores = () => Object.fromEntries(screen().standings.map((s) => [s.name, s.score]));
  const start = () => {
    send('screen', { type: 'start' });
    skip();
  };
  const card = (name: string, text: string) =>
    phone(name).choices.find((choice) => choice.text === text)!.id;
  /** Takes the first of the things offered, unless one is taken already. */
  const choose = (...artists: string[]) => {
    for (const name of artists) {
      const offer = phone(name).offers[0];
      if (offer) act(name, { kind: 'choose', promptId: offer.id });
    }
  };
  const draw = (name: string, drawing = line()) => {
    choose(name);
    act(name, { kind: 'part', from: 0, text: drawing });
    act(name, { kind: 'done' });
  };
  return {
    inbox,
    send,
    join,
    screen,
    game,
    phone,
    act,
    skip,
    pass,
    idOf,
    nameOf,
    scores,
    start,
    card,
    draw,
    choose,
  };
}

describe('a drawing', () => {
  it('keeps its points and widths', () => {
    const drawing = line(THIN) + THICK + encodePoint(-5, SIZE + 5);
    expect(decodeDrawing(drawing)).toEqual([
      {
        tip: THIN,
        points: [
          [10, 20],
          [300, 4000],
        ],
      },
      { tip: THICK, points: [[0, SIZE]] },
    ]);
  });

  it('leaves out half a point', () => {
    expect(decodeDrawing(line().slice(0, -2))[0]!.points).toHaveLength(1);
  });
});

describe('choosing what to draw', () => {
  it('offers each artist three things of their own, and one is used up', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    const offers = ['Ana', 'Ben', 'Cleo'].map((name) => t.phone(name).offers);
    expect(offers.map((each) => each.length)).toEqual([3, 3, 3]);
    expect(new Set(offers.flat().map((offer) => offer.id)).size).toBe(9);
    expect(t.phone('Ana').prompt).toBeNull();

    // Nothing is drawn yet, and nobody takes what another was offered.
    t.act('Ana', { kind: 'part', from: 0, text: line() });
    t.act('Ana', { kind: 'choose', promptId: offers[1]![0]!.id });
    expect(t.phone('Ana').drawing).toBe('');
    expect(t.phone('Ana').prompt).toBeNull();

    t.act('Ana', { kind: 'choose', promptId: offers[0]![2]!.id });
    expect(t.phone('Ana').prompt).toEqual(offers[0]![2]!.prompt);
    expect(t.phone('Ana').offers).toEqual([]);
    t.act('Ana', { kind: 'choose', promptId: offers[0]![0]!.id });
    expect(t.phone('Ana').prompt).toEqual(offers[0]![2]!.prompt);
  });
});

describe('a turn', () => {
  it('runs from drawing to the reveal and scores the artist and the guesser', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    expect(t.game().stage).toBe('draw');
    expect(t.game().rounds).toBe(2);
    t.choose('Ana', 'Ben', 'Cleo');
    const given = ['Ana', 'Ben', 'Cleo'].map((name) => t.phone(name).prompt!.en);
    expect(new Set(given).size).toBe(3);

    ['Ana', 'Ben', 'Cleo'].forEach((name) => t.draw(name));
    expect(t.game().stage).toBe('title');
    expect(t.game().drawing).toBe(line());

    const artist = t.nameOf(t.game().artist!);
    const [first, second] = ['Ana', 'Ben', 'Cleo'].filter((name) => name !== artist) as [
      string,
      string,
    ];
    const truth = given[['Ana', 'Ben', 'Cleo'].indexOf(artist)]!;

    t.act(artist, { kind: 'title', text: 'cheating' });
    t.act(first, { kind: 'title', text: truth.toUpperCase() });
    expect(t.phone(first).refused).toBe(true);
    t.act(first, { kind: 'title', text: 'rope' });
    t.act(second, { kind: 'title', text: 'mud' });
    expect(t.game().stage).toBe('guess');
    expect(t.game().cards).toHaveLength(5);

    t.act(artist, { kind: 'pick', cardId: t.card(artist, 'rope') });
    expect(t.phone(artist).pick).toBeNull();
    t.act(first, { kind: 'pick', cardId: t.card(first, truth) });
    t.act(second, { kind: 'pick', cardId: t.card(second, 'rope') });
    expect(t.game().stage).toBe('reveal');
    t.act(artist, { kind: 'laugh', cardId: t.card(artist, 'mud') });
    expect(t.phone(artist).laugh).not.toBeNull();
    t.skip();
    // The first guesser found it (100 for them and the artist) and their "rope" fooled one (50).
    expect(t.scores()).toEqual({ [artist]: 100, [first]: 150, [second]: 0 });
    t.pass();
    expect(t.game().stage).toBe('title');
  });

  it.each([3, 5, 8])(
    'plays a whole game with %i players and keeps every secret from the phones',
    (count) => {
      const names = NAMES.slice(0, count);
      const t = setUp(names);
      t.start();
      const rounds = count <= 5 ? 2 : 1;
      let shown = 0;
      const seenPrompts = new Set<string>();
      for (let round = 1; round <= rounds; round += 1) {
        expect(t.game().stage).toBe('draw');
        expect(t.game().round).toBe(round);
        t.choose(...names);
        const given = new Map(names.map((name) => [name, t.phone(name).prompt!.en]));
        for (const prompt of given.values()) seenPrompts.add(prompt);
        const before = new Map(names.map((name) => [name, t.inbox.get(name)!.length]));
        const since = (name: string) => JSON.stringify(t.inbox.get(name)!.slice(before.get(name)!));
        names.forEach((name) => t.draw(name));
        for (const name of names) {
          // Nobody else's prompt reaches a phone while drawing.
          for (const [other, prompt] of given) {
            if (other !== name) expect(since(name)).not.toContain(prompt);
          }
        }
        for (let i = 0; i < count; i += 1) {
          expect(t.game().stage).toBe('title');
          shown += 1;
          const artist = t.nameOf(t.game().artist!);
          const truth = given.get(artist)!;
          const others = names.filter((name) => name !== artist);
          const from = new Map(names.map((name) => [name, t.inbox.get(name)!.length]));
          const sinceTitle = (name: string) =>
            JSON.stringify(t.inbox.get(name)!.slice(from.get(name)!));
          others.forEach((name) => t.act(name, { kind: 'title', text: lies[names.indexOf(name)] }));
          expect(t.game().stage).toBe('guess');
          expect(t.game().cards).toHaveLength(Math.max(5, count));
          for (const name of names) {
            expect(sinceTitle(name)).not.toMatch(/"kind"|"authors"|decoy/);
            if (name === artist) continue;
            // The real title reaches a guesser only as one choice among the others.
            const early = t.inbox
              .get(name)!
              .slice(from.get(name)!)
              .filter(
                (message) =>
                  message.type === 'player-view' &&
                  (message.view.game as PlayerGame).stage === 'title',
              );
            expect(JSON.stringify(early)).not.toContain(truth);
          }
          others.forEach((name) => t.act(name, { kind: 'pick', cardId: t.card(name, truth) }));
          t.skip();
          t.skip();
        }
      }
      expect(t.screen().phase).toBe('final');
      expect(shown).toBe(count * rounds);
      expect(seenPrompts.size).toBe(count * rounds);
      // Each drawing: 100 for every guesser, and 100 to its artist for each of them.
      expect(t.screen().standings.map((s) => s.score)).toEqual(
        names.map(() => rounds * 2 * (count - 1) * 100),
      );
    },
  );

  it('takes a drawing in parts, ignoring repeats and gaps', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.choose('Ana', 'Ben', 'Cleo');
    const drawing = THIN + Array.from({ length: 2000 }, (_, i) => encodePoint(i, i)).join('');
    const parts = [0, 3000, 6000].map((from) => ({
      kind: 'part',
      from,
      text: drawing.slice(from, from + MAX_PART_LENGTH),
    }));
    t.act('Ana', parts[0]!);
    // A gap, then the same part twice, then the rest with an overlap.
    t.act('Ana', parts[2]!);
    t.act('Ana', parts[0]!);
    t.act('Ana', parts[1]!);
    t.act('Ana', { kind: 'part', from: 5000, text: drawing.slice(5000, 8000) });
    t.act('Ana', { kind: 'part', from: 8000, text: drawing.slice(8000) });
    t.act('Ana', { kind: 'done' });
    ['Ben', 'Cleo'].forEach((name) => t.act(name, { kind: 'done' }));
    expect(t.game().stage).toBe('title');
    expect(t.game().drawing).toBe(drawing);
    expect(t.game().artist).toBe(t.idOf('Ana'));
  });

  it('tells a phone that reconnects how much the host has', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.choose('Ana', 'Ben', 'Cleo');
    t.act('Ana', { kind: 'part', from: 0, text: line() });
    // Another player finishing is when everyone hears from the host again.
    t.act('Ben', { kind: 'done' });
    expect(t.phone('Ana').drawing).toBe(line());
    expect(t.phone('Cleo').drawing).toBe('');
  });

  it('refuses a drawing that is too big or not a drawing', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.choose('Ana', 'Ben', 'Cleo');
    t.act('Ana', { kind: 'part', from: 0, text: '<script>' });
    for (let from = 0; from < MAX_DRAWING_LENGTH + MAX_PART_LENGTH; from += MAX_PART_LENGTH) {
      t.act('Ana', { kind: 'part', from, text: 'A'.repeat(MAX_PART_LENGTH) });
    }
    t.act('Ben', { kind: 'done' });
    expect(t.phone('Ana').drawing).toHaveLength(MAX_DRAWING_LENGTH);
  });

  it('passes over empty drawings and finishes when nobody does anything', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.pass();
    expect(t.game().stage).toBe('draw');
    expect(t.game().round).toBe(2);
    t.pass();
    expect(t.screen().phase).toBe('final');
  });

  it('waits for a disconnected artist until time runs out', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dan']);
    t.start();
    t.act('Dan', { kind: 'part', from: 0, text: line() });
    ['Ana', 'Ben', 'Cleo'].forEach((name) => t.draw(name));
    expect(t.game().stage).toBe('draw');
    t.pass();
    expect(t.game().stage).toBe('title');
  });

  it("drops a removed artist's drawing", () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dan']);
    t.start();
    ['Ana', 'Ben', 'Cleo', 'Dan'].forEach((name) => t.draw(name));
    const gone = t.game().artist!;
    t.send('screen', { type: 'remove-player', playerId: gone });
    expect(t.game().stage).toBe('title');
    expect(t.game().artist).not.toBe(gone);
  });

  it('lets a late joiner write from the next drawing and draw from the next round', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.join('Dan');
    expect(t.phone('Dan').waiting).toBe(true);
    ['Ana', 'Ben', 'Cleo'].forEach((name) => t.draw(name));
    expect(t.phone('Dan').waiting).toBe(false);
    for (let i = 0; i < 3; i += 1) {
      t.skip();
      t.skip();
      t.skip();
      t.skip();
    }
    expect(t.game().stage).toBe('draw');
    expect(t.phone('Dan').offers).toHaveLength(3);
  });

  it('offers automatic, 1, 2 or 3 drawings each', () => {
    const t = setUp(NAMES.slice(0, 6));
    expect(t.screen().roundChoices).toEqual([0, 1, 2, 3]);
    expect(t.screen().rounds).toBe(0);
    t.send('screen', { type: 'set-rounds', rounds: 3 });
    t.start();
    expect(t.game().rounds).toBe(3);
  });

  it('keeps the language it started in, and shows the artist every language', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.send('screen', { type: 'set-language', language: 'de' });
    t.start();
    t.choose('Ana', 'Ben', 'Cleo');
    expect(t.phone('Ana').prompt!['pt-BR']).toMatch(/^ptthing/);
    ['Ana', 'Ben', 'Cleo'].forEach((name) => t.draw(name));
    t.send('screen', { type: 'set-language', language: 'en' });
    t.pass();
    expect(t.game().cards.every((card) => card.text.startsWith('de'))).toBe(true);
  });
});

describe('the prompts that come with the game', () => {
  it('load uncut', () => {
    const parsed = parsePrompts(JSON.stringify(content));
    expect(parsed).toEqual(content);
  });

  it('are handed to the game by its definition, and a bad file is refused', () => {
    const loaded = definition.create(JSON.stringify(content));
    expect(loaded.useContent('[{}]')).toEqual({ error: expect.stringContaining('Prompt 1') });
    expect(loaded.useContent(null)).toEqual({ count: content.length });
  });
});

describe('titles to suggest', () => {
  const offering: Prompt[] = prompts.map((prompt) => {
    const ideas = (language: string) =>
      Array.from({ length: 12 }, (_, n) => `${language}idea${n} of ${prompt.id}`);
    return {
      ...prompt,
      en: { ...prompt.en, ideas: ideas('en') },
      de: { ...prompt.de, ideas: ideas('de') },
      'pt-BR': { ...prompt['pt-BR'], ideas: ideas('pt') },
    };
  });

  it('go to everyone but the artist, and nobody gets the same', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dan'], createThatsNotAHorse(offering));
    t.start();
    ['Ana', 'Ben', 'Cleo', 'Dan'].forEach((name) => t.draw(name));
    expect(t.game().stage).toBe('title');
    const artist = t.game().artist!;
    const others = ['Ana', 'Ben', 'Cleo', 'Dan'].filter((name) => t.idOf(name) !== artist);
    expect(t.phone(t.nameOf(artist)).ideas).toEqual([]);
    const offered = others.flatMap((name) => t.phone(name).ideas);
    expect(offered).toHaveLength(9);
    expect(new Set(offered).size).toBe(9);
    t.act(others[0]!, { kind: 'title', text: t.phone(others[0]!).ideas[0]! });
    expect(t.phone(others[0]!).ideas).toEqual([]);
  });
});
