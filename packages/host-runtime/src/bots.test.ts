/** One person and some bots, through the shared host, on a clock under the test's control. */
import { readFileSync } from 'node:fs';
import { definition as court } from '../../games/couch-court/src/definition.ts';
import { definition as attic } from '../../games/nobody-leaves-the-attic/src/definition.ts';
import { definition as monster } from '../../games/have-you-seen-this-monster/src/definition.ts';
import { definition as masks } from '../../games/that-wasnt-me/src/definition.ts';
import { definition as answers } from '@couch-chaos/bad-answers/definition';
import { definition as cake } from '@couch-chaos/hands-off-the-cake/definition';
import { LANGUAGES, seeded, type GameDefinition, type Language } from '@couch-chaos/core';
import { definition as parade } from '../../games/i-saw-everything/src/definition.ts';
import {
  decodeDrawing,
  MAX_DRAWING_LENGTH,
  sketch,
  SKETCHED,
} from '../../games/thats-not-a-horse/src/index.ts';
import { definition as horse } from '../../games/thats-not-a-horse/src/definition.ts';
import { definition as facts } from '../../games/suspiciously-true/src/definition.ts';
import type { ClientMessage, HostMessage, PlayerView, ScreenView } from '@couch-chaos/protocol';
import { describe, expect, it } from 'vitest';
import { createHost, type HostedGame } from './index.ts';

const content = (path: string) =>
  readFileSync(new URL(`../../../content/${path}`, import.meta.url), 'utf8');
const load = (definition: GameDefinition, path: string) => definition.create(content(path)).module;

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

function setUp(module: HostedGame['module'], language: Language = 'en') {
  let secrets = 0;
  let command = 0;
  let now = 0;
  let due: number | null = null;
  const inbox = new Map<string, HostMessage[]>();
  const host = createHost(
    {
      port: 8321,
      newSecret: () => `secret-${(secrets += 1)}-${(secrets * 7919) % 104729}`,
      send: (id, message) => inbox.get(id)!.push(message),
      close: () => {},
      now: () => now,
      wakeAt: (time) => (due = time),
    },
    { games: [{ module }], settings: { language } },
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
  const screen = (): ScreenView =>
    inbox
      .get('screen')!
      .filter((message) => message.type === 'screen-view')
      .at(-1)!.view;
  const phone = (name: string): PlayerView =>
    inbox
      .get(name)!
      .filter((message) => message.type === 'player-view')
      .at(-1)!.view;
  const bots = (count: number) => {
    for (let i = 0; i < count; i += 1) send('screen', { type: 'add-bot' });
  };
  /** Runs the next timer. Returns how many milliseconds passed. */
  const pass = () => {
    expect(due, 'a timer is running').not.toBeNull();
    const before = now;
    now = due!;
    due = null;
    host.wake();
    return now - before;
  };

  open('screen', true);
  host.receive('screen', JSON.stringify({ type: 'watch' }));

  return { host, send, join, open, screen, phone, bots, pass, time: () => now, due: () => due };
}

const games = {
  'bad-answers': () => load(answers, 'prompts.json'),
  'couch-court': () => load(court, 'couch-court/cases.json'),
  'hands-off-the-cake': () => load(cake, 'hands-off-the-cake/treats.json'),
  'have-you-seen-this-monster': () => load(monster, 'have-you-seen-this-monster/monsters.json'),
  'i-saw-everything': () => load(parade, 'i-saw-everything/parade.json'),
  'nobody-leaves-the-attic': () => load(attic, 'nobody-leaves-the-attic/stories.json'),
  'suspiciously-true': () => load(facts, 'suspiciously-true/facts.json'),
  'that-wasnt-me': () => load(masks, 'that-wasnt-me/questions.json'),
  'thats-not-a-horse': () => load(horse, 'thats-not-a-horse/prompts.json'),
};

describe.each(Object.entries(games))('%s with bots', (_, module) => {
  it.each(LANGUAGES.flatMap((language) => [2, 7].map((count) => ({ language, count }))))(
    'plays to the end with one person and $count bots in $language',
    ({ language, count }) => {
      const { join, bots, send, screen, pass } = setUp(module(), language);
      join('Ana');
      bots(count);
      send('screen', { type: 'start' });
      for (let step = 0; step < 3000 && screen().phase !== 'final'; step += 1) pass();
      expect(screen().phase).toBe('final');
      expect(screen().standings).toHaveLength(count + 1);
      expect(screen().standings.some((standing) => standing.bot && standing.score > 0)).toBe(true);
    },
  );
});

describe('bots in the lobby', () => {
  const lobby = () => setUp(games['hands-off-the-cake']());

  it('need a person before the game can start', () => {
    const { bots, screen, join, send } = lobby();
    bots(3);
    expect(screen().players.map((player) => player.name)).toEqual([
      'Bot Crumb',
      'Bot Button',
      'Bot Zipper',
    ]);
    expect(screen().canStart).toBe(false);
    expect(screen().remote).toBeNull();
    join('Ana');
    expect(screen().canStart).toBe(true);
    send('screen', { type: 'start' });
    expect(screen().phase).toBe('intro');
    // Only the person has to say "Got it".
    send('Ana', { type: 'ready' });
    expect(screen().phase).toBe('playing');
  });

  it('never hold the remote, which can add them', () => {
    const { bots, screen, join, send, phone } = lobby();
    bots(1);
    join('Ana');
    expect(screen().remote).toBe(phone('Ana').playerId);
    send('Ana', { type: 'add-bot' });
    expect(screen().players).toHaveLength(3);
    const bot = screen().players[0]!;
    send('Ana', { type: 'pass-remote', playerId: bot.id });
    expect(screen().remote).toBe(phone('Ana').playerId);
    send('Ana', { type: 'remove-player', playerId: bot.id });
    expect(screen().players).toHaveLength(2);
  });

  it('stop at seven, and the newest makes room for a person', () => {
    const { bots, screen, join, host } = lobby();
    join('Ana');
    bots(9);
    expect(screen().players).toHaveLength(8);
    join('Ben');
    expect(screen().players.map((player) => player.name)).toContain('Ben');
    expect(screen().players.map((player) => player.name)).not.toContain('Bot Thimble');
    expect(screen().players).not.toContainEqual(expect.objectContaining({ name: 'Bot Patch' }));
    // Bots are nobody to the closing question and to downloads.
    expect(host.status().playerCount).toBe(2);
  });

  it('keep their names', () => {
    const { bots, open, send, host, screen } = lobby();
    bots(1);
    open('x');
    send('x', { type: 'claim', name: 'Bot Crumb' });
    send('x', { type: 'rejoin', token: '' });
    expect(screen().players).toHaveLength(1);
    expect(host.status().playerCount).toBe(0);
  });

  it('cannot start a game that does not know them', () => {
    const module = games['hands-off-the-cake']();
    const old = { ...module };
    delete old.botMove;
    const { bots, screen, join } = setUp(old);
    join('Ana');
    bots(2);
    expect(screen().canStart).toBe(false);
    expect(screen().games[0]!.bots).toBe(false);
  });
});

describe('the bots’ clock', () => {
  const playing = () => {
    const setup = setUp(games['hands-off-the-cake']());
    setup.join('Ana');
    setup.bots(7);
    setup.send('screen', { type: 'start' });
    setup.send('screen', { type: 'skip', turn: setup.screen().turn });
    expect(setup.screen().phase).toBe('playing');
    return setup;
  };
  const done = (screen: () => ScreenView) => (screen().game as { done: string[] }).done.length;

  it('lets them act one after another, all within about eight seconds', () => {
    const { screen, pass, time } = playing();
    const start = time();
    const waits = [];
    while (done(screen) < 7) waits.push(pass());
    expect(waits).toHaveLength(7);
    expect(waits[0]).toBeGreaterThanOrEqual(1500);
    expect(waits[0]).toBeLessThan(3000);
    for (const wait of waits.slice(1)) {
      expect(wait).toBeGreaterThanOrEqual(300);
      expect(wait).toBeLessThan(900);
    }
    expect(time() - start).toBeLessThan(8500);
  });

  it('stops while the game is paused', () => {
    const { send, screen, due } = playing();
    send('screen', { type: 'pause' });
    expect(due()).toBeNull();
    send('screen', { type: 'resume' });
    expect(due()).not.toBeNull();
    expect(done(screen)).toBe(0);
  });

  it('pauses the game when every person is gone', () => {
    const { host, screen, due } = playing();
    host.disconnect('Ana');
    expect(screen().pause).toBe('too-few');
    expect(due()).not.toBe(0);
    expect(done(screen)).toBe(0);
  });

  it('carries on after the host is reloaded', () => {
    const first = playing();
    first.pass();
    const saved = first.host.snapshot();
    const second = setUp(games['hands-off-the-cake']());
    second.host.restore(saved);
    expect(second.due()).not.toBeNull();
  });
});

describe('fairness', () => {
  /** How often a bot chooses the true answer, over many tries. */
  const share = (module: HostedGame['module'], state: unknown, truth: string) => {
    const random = seeded(() => 0.42);
    const context = {
      players: [],
      rounds: 1,
      language: 'en' as const,
      paused: false,
      elapsedMs: 0,
      random,
    };
    let right = 0;
    for (let i = 0; i < 4000; i += 1) {
      const [command] = module.botMove!(state, 'bot', context) as Record<string, string>[];
      if ((command!['answer'] ?? command!['cardId']) === truth) right += 1;
    }
    return right / 4000;
  };
  const state = { participants: ['bot'], picks: {}, turn: 1, question: 0 };

  it('lets a bot remember the parade about six times in ten', () => {
    const questions = [{ truth: 't', answers: ['a', 't', 'b', 'c'] }];
    const asked = { ...state, stage: 'answer', witness: 'other', questions };
    expect(share(games['i-saw-everything'](), asked, 't')).toBeCloseTo(0.6, 1);
  });

  it('lets a bot find a fact only by chance', () => {
    const card = (id: string, authors: string[] = []) => ({ id, authors });
    const cards = [card('a'), card('truth'), card('b'), card('c'), card('own', ['bot'])];
    const guessing = { ...state, stage: 'guess', cards };
    expect(share(games['suspiciously-true'](), guessing, 'truth')).toBeCloseTo(0.25, 1);
  });
});

describe('a bot’s answer in Bad Answers Only', () => {
  it('is in the screen’s language, and never one that a person is offered', () => {
    const { join, bots, send, screen, phone, pass } = setUp(games['bad-answers'](), 'de');
    join('Ana');
    bots(7);
    send('screen', { type: 'start' });
    send('screen', { type: 'skip', turn: screen().turn });
    const game = () => screen().game as { stage: string; cards: { text: string }[] };
    while (game().stage !== 'answer') pass();
    const offered = (phone('Ana').game as { ideas: { de: string }[] }).ideas;
    expect(offered.length).toBeGreaterThan(0);
    // Ana writes nothing, so every card is a bot's.
    while (game().stage !== 'vote') pass();
    const written = game().cards.map((card) => card.text);
    expect(new Set(written).size).toBe(7);
    for (const idea of offered) expect(written).not.toContain(idea.de);
  });
});

describe('the bots’ sketches', () => {
  const prompts = JSON.parse(content('thats-not-a-horse/prompts.json')) as { id: string }[];

  it('are 24, of things the game asks for, and small', () => {
    // Enough for the longest game: seven bots with three drawings each.
    expect(SKETCHED.size).toBe(24);
    for (const id of SKETCHED) {
      expect(prompts.map((prompt) => prompt.id)).toContain(id);
      expect(sketch(id).length).toBeLessThan(MAX_DRAWING_LENGTH / 10);
      expect(decodeDrawing(sketch(id)).length).toBeGreaterThan(5);
    }
  });

  it('are never repeated in the longest game, and people are not offered them', () => {
    const { join, bots, send, screen, phone, pass } = setUp(games['thats-not-a-horse']());
    join('Ana');
    bots(7);
    send('screen', { type: 'set-rounds', rounds: 3 });
    send('screen', { type: 'start' });
    const seen = new Map<number, string>();
    const offered = new Set<string>();
    for (let step = 0; step < 3000 && screen().phase !== 'final'; step += 1) {
      const game = screen().game as { turn: number; drawing: string | null } | null;
      if (game?.drawing) seen.set(game.turn, game.drawing);
      const mine = (phone('Ana').game as { offers?: { id: string }[] } | null)?.offers;
      for (const { id } of mine ?? []) offered.add(id);
      pass();
    }
    // Ana draws nothing, so these are the bots' 21 drawings.
    expect(seen.size).toBe(21);
    expect(new Set(seen.values()).size).toBe(21);
    for (const id of offered) expect(SKETCHED).not.toContain(id);
  });
});

describe('a bot as the friend to sound like', () => {
  it('comes with its character', () => {
    const { join, bots, send, screen, phone, pass } = setUp(games['that-wasnt-me']());
    join('Ana');
    bots(2);
    send('screen', { type: 'start' });
    send('screen', { type: 'skip', turn: screen().turn });
    while ((screen().game as { stage: string }).stage !== 'write') pass();
    const { frame } = phone('Ana').game as {
      frame: { name: string; character: number | null };
    };
    expect(['Bot Crumb', 'Bot Button']).toContain(frame.name);
    expect(frame.character).toBe(frame.name === 'Bot Crumb' ? 0 : 1);
  });
});

describe('a bot’s lie in Suspiciously True', () => {
  it('is a ready-made idea that no person is offered', () => {
    const { join, bots, send, screen, phone, pass } = setUp(games['suspiciously-true'](), 'de');
    join('Ana');
    bots(7);
    send('screen', { type: 'start' });
    send('screen', { type: 'skip', turn: screen().turn });
    const game = () => screen().game as { stage: string; cards: { text: string }[] };
    while (game().stage !== 'lie') pass();
    const offered = (phone('Ana').game as { ideas: string[] }).ideas;
    expect(offered).toHaveLength(3);
    while (game().stage !== 'guess') pass();
    const written = game().cards.map((card) => card.text);
    const facts = JSON.parse(content('suspiciously-true/facts.json')) as {
      de: { ideas: string[] };
    }[];
    const all = new Set(facts.flatMap((fact) => fact.de.ideas.map((idea) => idea.toLowerCase())));
    const lies = written.filter((text) => all.has(text.toLowerCase()));
    expect(lies).toHaveLength(7);
    for (const idea of offered) {
      expect(written.map((text) => text.toLowerCase())).not.toContain(idea.toLowerCase());
    }
  });
});

describe('a bot as lawyer in Couch Court', () => {
  it('shows its objects one by one, each with a line, and then rests', () => {
    const { join, bots, send, screen, pass } = setUp(games['couch-court']());
    join('Ana');
    bots(7);
    send('screen', { type: 'start' });
    send('screen', { type: 'skip', turn: screen().turn });
    interface Court {
      stage: string;
      lawyers: Record<string, string>;
      desk: Record<string, { text: string; line?: string }[]>;
    }
    const game = () => screen().game as Court;
    const botSpeaks = () =>
      screen().players.some((p) => p.bot && p.id === game().lawyers[game().stage]);
    for (let step = 0; step < 500 && !botSpeaks(); step += 1) pass();
    const side = game().stage;
    const seen: number[] = [0];
    while (game().stage === side) {
      pass();
      const count = game().desk[side]!.length;
      if (count !== seen.at(-1)) seen.push(count);
    }
    expect(seen).toEqual([0, 1, 2, 3]);
    const desk = game().desk[side]!;
    for (const object of desk) expect(object.line).toContain(object.text);
    expect(new Set(desk.map((object) => object.line)).size).toBe(3);
  });
});
