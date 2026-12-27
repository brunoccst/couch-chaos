import {
  ANSWER_MS,
  createBadAnswers,
  PROMPT_MS,
  RESULTS_MS,
  REVEAL_START_MS,
  VOTE_MS,
  type PlayerGame,
  type ScreenGame,
} from '@couch-chaos/bad-answers';
import type { ClientMessage, HostMessage } from '@couch-chaos/protocol';
import { beforeEach, describe, expect, it } from 'vitest';
import { createHost, type Host } from './index.ts';

type Without<T> = T extends unknown ? Omit<T, 'id'> : never;

const prompts = Array.from({ length: 6 }, (_, i) => ({
  id: `p${i}`,
  en: `Prompt ${i}`,
  de: `Frage ${i}`,
  'pt-BR': `Pergunta ${i}`,
}));

let host: Host;
let inbox: Map<string, HostMessage[]>;
let now: number;
let due: number | null;
let command: number;

beforeEach(() => {
  let secrets = 0;
  inbox = new Map();
  now = 1000;
  due = null;
  command = 0;
  host = createHost(
    {
      port: 8321,
      newSecret: () => `secret-${(secrets += 1)}`,
      send: (id, message) => inbox.get(id)!.push(message),
      close: () => {},
      now: () => now,
      wakeAt: (time) => (due = time),
    },
    { games: [{ module: createBadAnswers(prompts) }] },
  );
  open('screen', true);
  host.receive('screen', JSON.stringify({ type: 'watch' }));
});

function open(id: string, local = false): void {
  inbox.set(id, []);
  host.connect(id, { local });
}

function send(from: string, message: Without<Exclude<ClientMessage, { type: 'watch' }>>): void {
  host.receive(from, JSON.stringify({ ...message, id: `c${(command += 1)}` }));
}

function join(...names: string[]): void {
  for (const name of names) {
    open(name);
    send(name, { type: 'join', name });
  }
}

function last<T extends HostMessage['type']>(id: string, type: T) {
  return inbox
    .get(id)!
    .filter((message): message is Extract<HostMessage, { type: T }> => message.type === type)
    .at(-1);
}

const screen = () => last('screen', 'screen-view')!.view;
const game = () => screen().game as ScreenGame;
const phone = (name: string) => last(name, 'player-view')!.view;
const scores = () => Object.fromEntries(screen().standings.map((s) => [s.name, s.score]));

/** Lets the clock run until the host asked to be woken. */
function pass(ms?: number): void {
  if (ms === undefined) {
    expect(due, 'a timer is running').not.toBeNull();
    now = due!;
  } else {
    now += ms;
  }
  // The shell's timer is used up once it fires.
  due = null;
  host.wake();
}

const skip = () => send('screen', { type: 'skip', turn: screen().turn });

function answer(name: string, text = `${name} says no`, round = game().round): void {
  send(name, { type: 'game', command: { kind: 'answer', round, text } });
}

function draft(name: string, text: string): void {
  send(name, { type: 'game', command: { kind: 'draft', round: game().round, text } });
}

function vote(voter: string, author: string): void {
  const choice = (phone(voter).game as PlayerGame).choices.find(
    (c) => c.text === `${author} says no`,
  )!;
  send(voter, {
    type: 'game',
    command: { kind: 'vote', round: game().round, answerId: choice.id },
  });
}

/** Starts a game and goes past the introduction and the first prompt. */
function startRound(...names: string[]): void {
  join(...names);
  send('screen', { type: 'start' });
  skip();
  pass();
  expect(game().stage).toBe('answer');
}

function revealAll(): void {
  while (game().reveal.step < game().reveal.totalSteps) pass();
}

describe('starting', () => {
  it('needs three connected players, and only the host screen', () => {
    join('Ana', 'Ben');
    expect(screen().canStart).toBe(false);
    send('screen', { type: 'start' });
    expect(screen().phase).toBe('lobby');
    join('Cleo');
    send('Ana', { type: 'start' });
    expect(last('Ana', 'error')).toMatchObject({ code: 'not-allowed' });
    send('screen', { type: 'start' });
    expect(screen().phase).toBe('intro');
  });

  it('runs the introduction step by step, then round 1', () => {
    join('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'start' });
    const steps = [];
    while (screen().phase === 'intro') {
      steps.push(screen().intro!.stepId);
      expect(phone('Ana').intro!.stepId).toBe(screen().intro!.stepId);
      pass();
    }
    expect(steps).toEqual(['write', 'anonymous', 'vote', 'score']);
    expect(game()).toMatchObject({ stage: 'prompt', round: 1, rounds: 5 });
  });

  it('starts early once every connected player has read the introduction', () => {
    join('Ana', 'Ben', 'Cleo', 'Dan');
    host.disconnect('Dan');
    send('screen', { type: 'start' });
    send('Ana', { type: 'ready' });
    send('Ana', { type: 'ready' });
    send('Ben', { type: 'ready' });
    expect(screen().intro!.ready).toHaveLength(2);
    send('Cleo', { type: 'ready' });
    expect(screen().phase).toBe('playing');
  });

  it('shows the introduction only once', () => {
    join('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'start' });
    skip();
    send('screen', { type: 'to-lobby' });
    send('screen', { type: 'start' });
    expect(screen().phase).toBe('playing');
  });

  it('lets the host choose 3, 5 or 7 rounds', () => {
    send('screen', { type: 'set-rounds', rounds: 3 });
    send('screen', { type: 'set-rounds', rounds: 99 });
    expect(screen().rounds).toBe(3);
  });
});

describe('a round', () => {
  it('goes prompt, answer, vote, results, then the next round', () => {
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    expect(game().stage).toBe('vote');
    vote('Ana', 'Ben');
    vote('Ben', 'Cleo');
    vote('Cleo', 'Ben');
    expect(game().stage).toBe('results');
    revealAll();
    expect(scores()).toEqual({ Ben: 200, Cleo: 100, Ana: 0 });
    expect((phone('Ben').game as PlayerGame).result).toEqual({
      votes: 2,
      points: 200,
      winner: true,
    });
    expect(game().cards.find((card) => card.result!.winner)!.result!.author).toBe('Ben');
    pass(RESULTS_MS);
    expect(game()).toMatchObject({ stage: 'prompt', round: 2 });
  });

  it('never shows another answer before voting, nor an author before the reveal', () => {
    startRound('Ana', 'Ben', 'Cleo');
    answer('Ana', 'TOP SECRET');
    draft('Ben', 'HALF TYPED');
    for (const id of ['screen', 'Ben', 'Cleo']) {
      expect(JSON.stringify(inbox.get(id))).not.toMatch(/TOP SECRET/);
    }
    expect(JSON.stringify(inbox.get('screen'))).not.toMatch(/HALF TYPED/);
    expect(game().done).toHaveLength(1);
    answer('Ben');
    answer('Cleo');
    expect(game().cards).toHaveLength(3);
    expect(game().cards.every((card) => card.result === null)).toBe(true);
  });

  it('reveals the fewest votes first and gives points only as cards turn over', () => {
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    vote('Ana', 'Ben');
    vote('Ben', 'Cleo');
    vote('Cleo', 'Ben');
    expect(game().reveal).toEqual({ step: 0, totalSteps: 3 });
    expect(scores()).toEqual({ Ana: 0, Ben: 0, Cleo: 0 });
    pass(REVEAL_START_MS);
    expect(
      game()
        .cards.filter((card) => card.result)
        .map((card) => card.result!.author),
    ).toEqual(['Ana']);
    pass();
    expect(scores()).toEqual({ Ana: 0, Ben: 0, Cleo: 100 });
    expect(phone('Ben')).toMatchObject({ score: 0, game: { result: null } });
    skip();
    expect(scores()).toEqual({ Ana: 0, Ben: 200, Cleo: 100 });
  });

  it('lets every tied answer win', () => {
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    vote('Ana', 'Ben');
    vote('Ben', 'Cleo');
    vote('Cleo', 'Ana');
    revealAll();
    expect(game().cards.map((card) => card.result!.winner)).toEqual([true, true, true]);
    expect(screen().standings.map((standing) => standing.rank)).toEqual([1, 1, 1]);
  });

  it('refuses a vote for your own answer, and a second vote', () => {
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    const own = (phone('Ana').game as PlayerGame).choices.find((choice) => choice.own)!;
    send('Ana', { type: 'game', command: { kind: 'vote', round: 1, answerId: own.id } });
    expect((phone('Ana').game as PlayerGame).vote).toBeNull();
    vote('Ana', 'Ben');
    vote('Ana', 'Cleo');
    expect(
      (phone('Ana').game as PlayerGame).choices.find(
        (c) => c.id === (phone('Ana').game as PlayerGame).vote,
      )!.text,
    ).toBe('Ben says no');
  });

  it('uses what was typed when time runs out, and lets a player without answer vote', () => {
    startRound('Ana', 'Ben', 'Cleo');
    answer('Ana');
    draft('Ben', 'Ben says');
    draft('Ben', 'Ben says no');
    pass(ANSWER_MS);
    expect(
      game()
        .cards.map((card) => card.text)
        .sort(),
    ).toEqual(['Ana says no', 'Ben says no']);
    vote('Cleo', 'Ana');
    vote('Ana', 'Ben');
    vote('Ben', 'Ana');
    revealAll();
    expect(scores()).toEqual({ Ana: 200, Ben: 100, Cleo: 0 });
  });

  it('skips voting with one answer, which earns nothing', () => {
    startRound('Ana', 'Ben', 'Cleo');
    answer('Ana');
    pass(ANSWER_MS);
    expect(game().stage).toBe('results');
    expect(game().reveal.totalSteps).toBe(1);
    pass();
    expect(game().cards[0]!.result).toMatchObject({ author: 'Ana', votes: 0, winner: false });
  });

  it('copes with no answers at all', () => {
    startRound('Ana', 'Ben', 'Cleo');
    pass(ANSWER_MS);
    expect(game()).toMatchObject({ stage: 'results', cards: [], reveal: { totalSteps: 0 } });
    pass(RESULTS_MS);
    expect(game().round).toBe(2);
  });

  it('ends voting when time runs out', () => {
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    pass(VOTE_MS);
    expect(game().stage).toBe('results');
  });

  it('ignores a command that arrives for an earlier round', () => {
    startRound('Ana', 'Ben', 'Cleo');
    pass(ANSWER_MS);
    pass(RESULTS_MS);
    pass(PROMPT_MS);
    answer('Ana', 'old news', 1);
    expect(game().done).toEqual([]);
  });

  it('skips only once when the same press arrives twice', () => {
    startRound('Ana', 'Ben', 'Cleo');
    const turn = screen().turn;
    send('screen', { type: 'skip', turn });
    send('screen', { type: 'skip', turn });
    expect(game().stage).toBe('results');
    expect(screen().turn).toBe(turn + 1);
  });

  it('uses a different prompt each round', () => {
    send('screen', { type: 'set-rounds', rounds: 5 });
    join('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'start' });
    skip();
    const seen = new Set<string>();
    while (screen().phase === 'playing') {
      seen.add(game().prompt.en);
      pass();
    }
    expect(seen.size).toBe(5);
  });
});

describe('players coming and going', () => {
  it('keeps answer, vote, name and score after a reload', () => {
    startRound('Ana', 'Ben', 'Cleo');
    answer('Ana');
    const token = last('Ana', 'seated')!.token;
    host.disconnect('Ana');
    open('Ana');
    send('Ana', { type: 'rejoin', token });
    expect(phone('Ana')).toMatchObject({ name: 'Ana', game: { answer: 'Ana says no' } });
  });

  it('moves on without a disconnected player once the others are done', () => {
    startRound('Ana', 'Ben', 'Cleo', 'Dan');
    answer('Ana');
    answer('Ben');
    answer('Cleo');
    expect(game().stage).toBe('answer');
    host.disconnect('Dan');
    expect(game().stage).toBe('vote');
  });

  it('makes a late joiner wait for the next round, starting at 0', () => {
    startRound('Ana', 'Ben', 'Cleo');
    join('Dan');
    expect(phone('Dan')).toMatchObject({ score: 0, game: { waiting: true } });
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    expect(game().stage).toBe('vote');
    expect((phone('Dan').game as PlayerGame).choices).toEqual([]);
    skip();
    revealAll();
    pass();
    expect((phone('Dan').game as PlayerGame).waiting).toBe(false);
  });

  it('pauses below three players and resumes by itself', () => {
    startRound('Ana', 'Ben', 'Cleo');
    pass(10_000);
    host.disconnect('Cleo');
    expect(screen()).toMatchObject({ pause: 'too-few', clock: { remainingMs: 65_000 } });
    expect(due).toBeNull();
    now += 100_000;
    host.wake();
    expect(game().stage).toBe('answer');
    join('Dan');
    expect(screen()).toMatchObject({ pause: null, clock: { remainingMs: 65_000 } });
    expect(due).toBe(now + 65_000);
  });

  it('removes a player with their answer and votes, and tells that phone', () => {
    startRound('Ana', 'Ben', 'Cleo', 'Dan');
    for (const name of ['Ana', 'Ben', 'Cleo', 'Dan']) answer(name);
    vote('Ana', 'Dan');
    vote('Dan', 'Ana');
    send('screen', { type: 'remove-player', playerId: phone('Dan').playerId });
    expect(last('Dan', 'removed')).toBeDefined();
    expect(game().cards).toHaveLength(3);
    expect(screen().players).toHaveLength(3);
    // Ana's vote went with Dan's answer, so Ana can vote again.
    expect((phone('Ana').game as PlayerGame).vote).toBeNull();
  });

  it('gives a new player the free seat of a removed one', () => {
    join('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'remove-player', playerId: phone('Ben').playerId });
    join('Dan');
    expect(phone('Dan').seat).toBe(1);
  });
});

describe('pause', () => {
  it('stops the clock and holds back answers until resumed', () => {
    startRound('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'pause' });
    now += 500_000;
    host.wake();
    answer('Ana');
    draft('Ben', 'kept');
    expect(game()).toMatchObject({ stage: 'answer', done: [] });
    send('screen', { type: 'resume' });
    expect(screen().clock!.remainingMs).toBe(ANSWER_MS);
    pass();
    expect(game().stage).toBe('results');
  });

  it('also holds the introduction', () => {
    join('Ana', 'Ben', 'Cleo');
    send('screen', { type: 'start' });
    send('screen', { type: 'pause' });
    for (const name of ['Ana', 'Ben', 'Cleo']) send(name, { type: 'ready' });
    expect(screen().phase).toBe('intro');
    send('screen', { type: 'resume' });
    expect(screen().phase).toBe('playing');
  });
});

describe('the end', () => {
  function playToTheEnd(): void {
    send('screen', { type: 'set-rounds', rounds: 3 });
    startRound('Ana', 'Ben', 'Cleo');
    for (const name of ['Ana', 'Ben', 'Cleo']) answer(name);
    vote('Ana', 'Ben');
    vote('Ben', 'Cleo');
    vote('Cleo', 'Ben');
    while (screen().phase === 'playing') pass();
  }

  it('ranks everyone, with shared ranks for ties', () => {
    playToTheEnd();
    expect(screen().standings.map((s) => [s.name, s.score, s.rank])).toEqual([
      ['Ben', 200, 1],
      ['Cleo', 100, 2],
      ['Ana', 0, 3],
    ]);
    expect(phone('Cleo')).toMatchObject({ phase: 'final', rank: 2, score: 100 });
    expect(due).toBeNull();
  });

  it('plays again from zero without the introduction, or goes to the lobby', () => {
    playToTheEnd();
    send('screen', { type: 'play-again' });
    expect(screen().phase).toBe('playing');
    expect(scores()).toEqual({ Ana: 0, Ben: 0, Cleo: 0 });
    send('screen', { type: 'to-lobby' });
    expect(screen()).toMatchObject({ phase: 'lobby', game: null, clock: null });
  });
});

describe('a second shared screen', () => {
  const tv = () => last('tv', 'screen-view')!.view;

  function watch(id: string): void {
    open(id);
    host.receive(id, JSON.stringify({ type: 'watch', key: 'tv-key' }));
  }

  it('only watches until the host screen allows it, also after a reload', () => {
    join('Ana', 'Ben', 'Cleo');
    watch('tv');
    expect(tv()).toMatchObject({ canControl: false, addresses: [], otherScreens: [] });
    send('tv', { type: 'start' });
    expect(last('tv', 'error')).toMatchObject({ code: 'not-allowed' });

    const code = tv().screenCode!;
    expect(screen().otherScreens).toEqual([{ code, allowed: false }]);
    send('screen', { type: 'allow-screen', code, allowed: true });
    expect(tv().canControl).toBe(true);
    send('tv', { type: 'start' });
    expect(screen().phase).toBe('intro');

    host.disconnect('tv');
    expect(screen().otherScreens).toEqual([]);
    watch('tv');
    expect(tv()).toMatchObject({ canControl: true, screenCode: code });

    send('screen', { type: 'allow-screen', code, allowed: false });
    send('tv', { type: 'skip', turn: tv().turn });
    expect(screen().phase).toBe('intro');
  });

  it('cannot allow itself, and neither can a phone', () => {
    join('Ana');
    watch('tv');
    const code = tv().screenCode!;
    send('tv', { type: 'allow-screen', code, allowed: true });
    send('Ana', { type: 'allow-screen', code, allowed: true });
    expect(tv().canControl).toBe(false);
    send('screen', { type: 'allow-screen', code, allowed: true });
    send('tv', { type: 'allow-screen', code, allowed: false });
    expect(tv().canControl).toBe(true);
  });
});

describe('losing the connection at any moment', () => {
  const stages = ['lobby', 'intro', 'prompt', 'answer', 'vote', 'results', 'final'] as const;

  function reach(stage: (typeof stages)[number]): void {
    send('screen', { type: 'set-rounds', rounds: 3 });
    join('Ana', 'Ben', 'Cleo', 'Dan');
    if (stage === 'lobby') return;
    send('screen', { type: 'start' });
    if (stage === 'intro') return;
    skip();
    if (stage === 'prompt') return;
    pass();
    if (stage === 'answer') return;
    for (const name of ['Ana', 'Ben', 'Cleo', 'Dan']) answer(name);
    if (stage === 'vote') return;
    skip();
    if (stage === 'results') return;
    while (screen().phase === 'playing') pass();
  }

  it.each(stages)('gives a phone its seat back during %s', (stage) => {
    reach(stage);
    const before = phone('Dan');
    const token = last('Dan', 'seated')!.token;
    host.disconnect('Dan');
    open('Dan');
    send('Dan', { type: 'rejoin', token });
    expect(phone('Dan')).toMatchObject({
      phase: before.phase,
      name: 'Dan',
      seat: before.seat,
      score: before.score,
      pause: null,
    });
    expect(phone('Dan').game).toEqual(before.game);
  });

  it.each(stages)('lets a phone that lost its token claim its seat during %s', (stage) => {
    reach(stage);
    const before = phone('Dan');
    host.disconnect('Dan');
    open('new');
    send('new', { type: 'claim', name: 'dan' });
    expect(last('new', 'player-view')!.view.playerId).toBe(before.playerId);
  });
});
