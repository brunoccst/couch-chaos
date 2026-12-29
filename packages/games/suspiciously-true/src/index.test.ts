/** Full games through the shared host, with simulated phones and a clock under the test's control. */
import { Session } from '@couch-chaos/core';
import { createHost, type Host } from '@couch-chaos/host-runtime';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import content from '../../../../content/suspiciously-true/facts.json' with { type: 'json' };
import { definition } from './definition.ts';
import {
  createSuspiciouslyTrue,
  parseFacts,
  pointsFor,
  TOPICS,
  type Fact,
  type PlayerGame,
  type ScreenGame,
} from './index.ts';

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

/** Facts whose every secret is easy to find in a message. */
const facts: Fact[] = Array.from({ length: 40 }, (_, i) => {
  const text = (language: string) => ({
    text: `${language} fact ${i} ____`,
    truth: `${language}truth${i}x`,
    decoys: ['alpha', 'bravo', 'charlie', 'delta'].map((word) => `${language}${word}${i}`),
  });
  return {
    id: `f${i}`,
    topic: TOPICS[i % TOPICS.length]!,
    source: `Source ${i}`,
    en: text('en'),
    de: text('de'),
    'pt-BR': text('pt'),
  };
});

const lies = ['rope', 'mud', 'hats', 'fog', 'tin', 'oil', 'wax', 'ink'];

function setUp(names: string[], module = createSuspiciouslyTrue(facts)) {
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
  const send = (from: string, message: Without<Exclude<ClientMessage, { type: 'watch' }>>) =>
    host.receive(from, JSON.stringify({ ...message, id: `c${(command += 1)}` }));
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
    send(name, { type: 'game', command: { question: game().question, ...action } });
  const skip = () => send('screen', { type: 'skip', turn: screen().turn });
  const pass = () => {
    expect(due, 'a timer is running').not.toBeNull();
    now = due!;
    due = null;
    host.wake();
  };
  const idOf = (name: string) => screen().players.find((player) => player.name === name)!.id;
  const scores = () => Object.fromEntries(screen().standings.map((s) => [s.name, s.score]));
  /** Starts and leaves the introduction. */
  const start = () => {
    send('screen', { type: 'start' });
    skip();
  };
  const card = (name: string, text: string | RegExp) =>
    phone(name).choices.find((choice) =>
      typeof text === 'string' ? choice.text === text : text.test(choice.text),
    )!.id;
  return {
    host,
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
    scores,
    start,
    card,
  };
}

/** Plays whatever is left of one question with nobody doing anything. */
function passQuestion(t: ReturnType<typeof setUp>): void {
  const { question } = t.game();
  while (t.screen().phase === 'playing' && t.game().question === question) t.pass();
}

describe('points', () => {
  it.each([
    [5, [1, 1, 2, 2, 3]],
    [7, [1, 1, 1, 2, 2, 2, 3]],
    [9, [1, 1, 1, 1, 2, 2, 2, 2, 3]],
  ])('rise over a game of %i questions', (questions, times) => {
    for (const [i, factor] of times.entries()) {
      expect(pointsFor(i + 1, questions)).toEqual({ truth: 100 * factor, fool: 50 * factor });
    }
  });
});

describe('a question', () => {
  it('runs from the topic to the reveal, with a merged lie, a typed truth and laughs', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    expect(t.game().stage).toBe('choose');
    expect(t.game().chooser).toBe(t.idOf('Ana'));
    expect(t.phone('Ana').topics).toHaveLength(4);
    expect(t.phone('Ben').topics).toEqual([]);

    const topic = t.phone('Ana').topics[2]!;
    t.act('Ben', { kind: 'topic', topic });
    expect(t.game().stage).toBe('choose');
    t.act('Ana', { kind: 'topic', topic });
    expect(t.game().stage).toBe('lie');
    expect(t.game().topic).toBe(topic);
    const n = Number(/fact (\d+)/.exec(t.game().text!)![1]);

    // The truth, even in another language and with other capitals, is privately refused.
    t.act('Ana', { kind: 'lie', text: `The PTTRUTH${n}x.` });
    expect(t.phone('Ana').refused).toBe(true);
    expect(t.phone('Ana').answer).toBeNull();
    expect(t.phone('Ben').refused).toBe(false);
    expect(t.game().done).toEqual([]);

    t.act('Ana', { kind: 'lie', text: 'Rope.' });
    expect(t.phone('Ana').answer).toBe('Rope');
    t.act('Ben', { kind: 'lie', text: 'rope' });
    t.act('Cleo', { kind: 'lie', text: 'mud' });
    expect(t.game().stage).toBe('guess');
    expect(t.game().cards).toHaveLength(5);
    expect(t.game().cards.every((card) => card.result === null)).toBe(true);
    expect(t.phone('Ana').choices.filter((choice) => choice.own)).toHaveLength(1);
    expect(t.phone('Ben').choices.filter((choice) => choice.own)).toHaveLength(1);

    // Nobody picks their own, and laughing has to wait until the player has picked.
    t.act('Ana', { kind: 'pick', cardId: t.card('Ana', /^rope$/i) });
    t.act('Cleo', { kind: 'laugh', cardId: t.card('Cleo', /^rope$/i) });
    expect(t.phone('Cleo').laugh).toBeNull();
    expect(t.phone('Ana').pick).toBeNull();

    t.act('Ana', { kind: 'pick', cardId: t.card('Ana', `entruth${n}x`) });
    t.act('Ben', { kind: 'pick', cardId: t.card('Ben', 'mud') });
    t.act('Cleo', { kind: 'pick', cardId: t.card('Cleo', /^rope$/i) });
    expect(t.game().stage).toBe('reveal');
    t.act('Cleo', { kind: 'laugh', cardId: t.card('Cleo', /^rope$/i) });
    expect(t.phone('Cleo').laugh).not.toBeNull();

    expect(t.game().source).toBeNull();
    t.skip();
    expect(t.game().source).toBe(`Source ${n}`);
    // Ana found the truth; both authors of "rope" fooled Cleo; Cleo's "mud" fooled Ben.
    expect(t.scores()).toEqual({ Ana: 150, Ben: 50, Cleo: 50 });
    expect(t.phone('Ana').points).toBe(150);
    expect(
      t
        .game()
        .cards.map((card) => card.result?.kind)
        .sort(),
    ).toEqual(['decoy', 'decoy', 'lie', 'lie', 'truth']);
    t.pass();
    expect(t.game().question).toBe(2);
    expect(t.game().chooser).toBe(t.idOf('Ben'));
  });

  it.each([3, 5, 8])(
    'plays a whole game with %i players and keeps every secret from the phones',
    (count) => {
      const names = ['Ana', 'Ben', 'Cleo', 'Dan', 'Eva', 'Fil', 'Gil', 'Hal'].slice(0, count);
      const t = setUp(names);
      t.start();
      const seen = new Set<string>();
      for (let question = 1; question <= 7; question += 1) {
        expect(t.game().question).toBe(question);
        if (question < 7) t.skip();
        else expect(t.game().stage).toBe('lie');
        const n = /fact (\d+)/.exec(t.game().text!)![1]!;
        expect(seen.has(n)).toBe(false);
        seen.add(n);
        const before = new Map(names.map((name) => [name, t.inbox.get(name)!.length]));
        const since = (name: string) => JSON.stringify(t.inbox.get(name)!.slice(before.get(name)!));

        names.forEach((name, i) => t.act(name, { kind: 'lie', text: `${lies[i]} ${n}` }));
        expect(t.game().stage).toBe('guess');
        expect(t.game().cards).toHaveLength(Math.max(5, count + 1));
        for (const name of names) {
          // Which card is true, made up or whose stays on the host.
          expect(since(name)).not.toMatch(/"kind"|"authors"|Source|decoy/);
        }
        // Nothing but the player's own lie reached a phone while the others were writing.
        const writing = t.inbox
          .get('Ana')!
          .slice(before.get('Ana')!)
          .filter(
            (message) =>
              message.type === 'player-view' && (message.view.game as PlayerGame).stage === 'lie',
          );
        expect(JSON.stringify(writing)).not.toMatch(new RegExp(`mud|truth${n}x`));

        names.forEach((name) =>
          t.act(name, { kind: 'pick', cardId: t.card(name, `entruth${n}x`) }),
        );
        t.skip();
        t.skip();
      }
      expect(t.screen().phase).toBe('final');
      // Everyone found the truth every time: 100 x (1+1+1+2+2+2+3), all tied for first.
      expect(t.screen().standings.map((s) => [s.score, s.rank])).toEqual(
        names.map(() => [1200, 1]),
      );
    },
  );

  it('uses half-typed lies when time runs out, and adds no card for silence or the truth', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.skip();
    const n = /fact (\d+)/.exec(t.game().text!)![1]!;
    t.act('Ana', { kind: 'draft', text: 'half a lie' });
    t.act('Ben', { kind: 'draft', text: `entruth${n}x` });
    t.pass();
    expect(t.game().stage).toBe('guess');
    expect(t.game().cards).toHaveLength(5);
    expect(t.game().cards.map((card) => card.text)).toContain('half a lie');
    expect(t.game().cards.filter((card) => card.text === `entruth${n}x`)).toHaveLength(1);
  });

  it('finishes when nobody does anything', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.send('screen', { type: 'set-rounds', rounds: 5 });
    t.start();
    for (let question = 1; question <= 5; question += 1) passQuestion(t);
    expect(t.screen().phase).toBe('final');
    expect(t.screen().standings.map((s) => s.score)).toEqual([0, 0, 0]);
  });

  it('offers 5, 7 or 9 questions', () => {
    const t = setUp([]);
    expect(t.screen().rounds).toBe(7);
    expect(t.screen().roundChoices).toEqual([5, 7, 9]);
    t.send('screen', { type: 'set-rounds', rounds: 3 });
    expect(t.screen().rounds).toBe(7);
  });

  it('starts at its own length after another game was chosen', () => {
    const session = new Session(createSuspiciouslyTrue(facts), {
      now: () => 0,
      random: () => 0,
      newSecret: () => 'x',
    });
    const other = {
      ...createSuspiciouslyTrue(facts),
      id: 'other',
      length: { choices: [3, 5, 7], standard: 5 },
    };
    session.useGame(other as never);
    expect(session.rounds).toBe(5);
    session.useGame(createSuspiciouslyTrue(facts));
    expect(session.rounds).toBe(7);
  });

  it('lets a late joiner in from the next question', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.start();
    t.skip();
    t.join('Dan');
    expect(t.phone('Dan').waiting).toBe(true);
    t.act('Dan', { kind: 'lie', text: 'late' });
    ['Ana', 'Ben', 'Cleo'].forEach((name, i) => t.act(name, { kind: 'lie', text: lies[i] }));
    expect(t.game().stage).toBe('guess');
    expect(t.phone('Dan').choices).toEqual([]);
    passQuestion(t);
    expect(t.phone('Dan').waiting).toBe(false);
  });

  it('forgets a removed player, their lie and their pick', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo', 'Dan']);
    t.start();
    t.skip();
    ['Ana', 'Ben', 'Cleo', 'Dan'].forEach((name, i) => t.act(name, { kind: 'lie', text: lies[i] }));
    t.act('Ana', { kind: 'pick', cardId: t.card('Ana', 'fog') });
    t.send('screen', { type: 'remove-player', playerId: t.idOf('Dan') });
    expect(t.game().cards.map((card) => card.text)).not.toContain('fog');
    expect(t.phone('Ana').pick).toBeNull();
    expect(t.game().participants).toHaveLength(3);
  });

  it('keeps the language it started in', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.send('screen', { type: 'set-language', language: 'de' });
    t.start();
    t.skip();
    t.send('screen', { type: 'set-language', language: 'en' });
    expect(t.game().language).toBe('de');
    expect(t.game().text).toMatch(/^de fact/);
    expect(t.phone('Ana').language).toBe('de');
    t.pass();
    expect(t.game().cards.every((card) => card.text.startsWith('de'))).toBe(true);
  });

  it('names the funniest answers after the last question', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo']);
    t.send('screen', { type: 'set-rounds', rounds: 5 });
    t.start();
    for (let question = 1; question <= 4; question += 1) passQuestion(t);
    ['Ana', 'Ben', 'Cleo'].forEach((name, i) => t.act(name, { kind: 'lie', text: lies[i] }));
    t.act('Ben', { kind: 'pick', cardId: t.card('Ben', 'rope') });
    t.act('Ben', { kind: 'laugh', cardId: t.card('Ben', 'rope') });
    t.pass();
    t.skip();
    t.skip();
    expect(t.game().stage).toBe('laughs');
    expect(t.game().funniest).toEqual({ players: [t.idOf('Ana')], laughs: 1 });
    t.pass();
    expect(t.screen().phase).toBe('final');
  });

  it('asks other facts in the next game', () => {
    const t = setUp(['Ana', 'Ben', 'Cleo'], createSuspiciouslyTrue(facts));
    const asked: string[] = [];
    t.start();
    for (let game = 0; game < 3; game += 1) {
      for (let question = 1; question <= 7; question += 1) {
        if (t.game().stage === 'choose') t.skip();
        asked.push(t.game().text!);
        passQuestion(t);
      }
      t.send('screen', { type: 'play-again' });
    }
    expect(new Set(asked).size).toBe(21);
  });
});

describe('the facts that come with the game', () => {
  it('load, with answers that fit the limit uncut', () => {
    const parsed = parseFacts(JSON.stringify(content));
    expect(parsed).toHaveLength(content.length);
    for (const [i, fact] of parsed.entries()) {
      for (const language of ['en', 'de', 'pt-BR'] as const) {
        expect(fact[language]).toEqual(content[i]![language]);
      }
    }
  });

  it('are handed to the game by its definition, and a bad file is refused', () => {
    const loaded = definition.create(JSON.stringify(content));
    expect(loaded.useContent('[{}]')).toEqual({ error: expect.stringContaining('Fact 1') });
    expect(loaded.useContent(null)).toEqual({ count: content.length });
  });
});

describe('lies to suggest', () => {
  const offering = facts.map((fact) => {
    const ideas = (language: string) => Array.from({ length: 12 }, (_, n) => `${language}idea${n}`);
    return {
      ...fact,
      en: { ...fact.en, ideas: ideas('en') },
      de: { ...fact.de, ideas: ideas('de') },
      'pt-BR': { ...fact['pt-BR'], ideas: ideas('pt') },
    };
  });

  it('are three to a player, shared by nobody, until that player has answered', () => {
    const names = ['Ana', 'Ben', 'Cleo'];
    const t = setUp(names, createSuspiciouslyTrue(offering));
    t.send('screen', { type: 'set-language', language: 'de' });
    t.start();
    t.act('Ana', { kind: 'topic', topic: t.phone('Ana').topics[0]! });
    const offered = names.flatMap((name) => t.phone(name).ideas);
    expect(offered).toHaveLength(9);
    expect(new Set(offered).size).toBe(9);
    expect(offered.every((idea) => idea.startsWith('deidea'))).toBe(true);
    t.act('Ben', { kind: 'lie', text: t.phone('Ben').ideas[0]! });
    expect(t.phone('Ben').ideas).toEqual([]);
  });
});
