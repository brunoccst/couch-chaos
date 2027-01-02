import { readFileSync } from 'node:fs';
import { seeded, Session, type PlayerId } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import {
  createDragon,
  EARLIEST_LOOK_MS,
  goldFor,
  GRAB_MS,
  LOOKS,
  parseContent,
  READY_MS,
  SNORTS,
  WAKE_MS,
  CAUGHT_MS,
  type Command,
  type ScreenGame,
} from './index.ts';

const caves = parseContent(
  readFileSync(
    new URL('../../../../content/the-dragon-is-only-napping/caves.json', import.meta.url),
    'utf8',
  ),
);

/** A session on a clock that the test moves. */
function play(people = 4, bots = 0) {
  let now = 0;
  let secrets = 0;
  const session = new Session(createDragon(caves), {
    now: () => now,
    random: seeded(() => 0.37),
    newSecret: () => `s${(secrets += 1)}`,
  });
  for (let i = 0; i < people; i += 1) session.join(['Ana', 'Ben', 'Cleo', 'Dan'][i]!);
  for (let i = 0; i < bots; i += 1) session.addBot();
  session.start();
  session.skip(session.turn);
  const pass = (ms: number) => {
    const until = now + ms;
    for (let wake = session.wakeAt(); wake !== null && wake <= until; wake = session.wakeAt()) {
      now = Math.max(now, wake);
      session.wake();
    }
    now = until;
  };
  const screen = () => session.screenGame() as ScreenGame;
  const send = (id: PlayerId, kind: Command['kind']) =>
    session.command(id, { kind, turn: screen().turn, look: screen().look });
  const dragon = () => screen().dragon!;
  const thieves = () => session.players.map((p) => p.id).filter((id) => id !== dragon());
  const score = (id: PlayerId) => session.standings().find((each) => each.id === id)!.score;
  return { session, pass, screen, send, dragon, thieves, score };
}

describe('the gold', () => {
  it('grows faster the longer it is held', () => {
    const steps = [2, 4, 6, 8].map((s) => goldFor(s * 1000));
    const gains = steps.slice(1).map((gold, i) => gold - steps[i]!);
    expect(gains[1]).toBeGreaterThan(gains[0]!);
    expect(gains[2]).toBeGreaterThan(gains[1]!);
    expect(goldFor(GRAB_MS * 3)).toBe(goldFor(GRAB_MS));
  });
});

describe('a look', () => {
  it('lets those who let go keep it, and gives the dragon the rest', () => {
    const game = play();
    game.pass(READY_MS);
    const [early, late, never] = game.thieves();
    game.send(early!, 'hold');
    game.send(late!, 'hold');
    game.pass(3000);
    game.send(early!, 'release');
    game.send(game.dragon(), 'peek');
    expect(game.screen().stage).toBe('wake');
    game.pass(WAKE_MS);
    expect(game.screen().stage).toBe('caught');
    expect(game.score(early!)).toBe(goldFor(3000));
    expect(game.score(late!)).toBe(0);
    expect(game.score(never!)).toBe(0);
    expect(game.score(game.dragon())).toBe(goldFor(3000));
  });

  it('forgives a finger that comes up in time, and gives nothing for the delay', () => {
    const game = play();
    game.pass(READY_MS);
    const thief = game.thieves()[0]!;
    game.send(thief, 'hold');
    game.pass(4000);
    game.send(game.dragon(), 'peek');
    game.pass(WAKE_MS - 100);
    game.send(thief, 'release');
    game.pass(100);
    expect(game.score(thief)).toBe(goldFor(4000));
    expect(game.score(game.dragon())).toBe(0);
  });

  it('cannot be cut short at once, and ends by itself', () => {
    const game = play();
    game.pass(READY_MS);
    game.send(game.dragon(), 'peek');
    expect(game.screen().stage).toBe('grab');
    const thief = game.thieves()[0]!;
    game.send(thief, 'hold');
    game.pass(GRAB_MS);
    expect(game.screen().stage).toBe('wake');
    game.pass(WAKE_MS);
    expect(game.score(game.dragon())).toBe(goldFor(GRAB_MS));
    expect(EARLIEST_LOOK_MS).toBeLessThan(GRAB_MS);
  });

  it('allows two fake snorts a turn, and only the dragon', () => {
    const game = play();
    game.pass(READY_MS);
    game.send(game.thieves()[0]!, 'snort');
    for (let i = 0; i < SNORTS + 2; i += 1) game.send(game.dragon(), 'snort');
    expect(game.screen().snorts).toBe(SNORTS);
    expect(game.screen().stage).toBe('grab');
  });

  it('does not count time spent paused', () => {
    const game = play();
    game.pass(READY_MS);
    const thief = game.thieves()[0]!;
    game.send(thief, 'hold');
    game.pass(2000);
    game.session.setPaused(true);
    game.pass(60_000);
    game.send(thief, 'release');
    expect(game.screen().thieves.find((each) => each.id === thief)!.sack).toBe(goldFor(2000));
  });

  it('keeps what a phone holds when it goes away', () => {
    const game = play();
    game.pass(READY_MS);
    const thief = game.thieves()[0]!;
    game.send(thief, 'hold');
    game.pass(5000);
    game.session.setConnected(thief, false);
    expect(game.screen().thieves.find((each) => each.id === thief)!.sack).toBe(goldFor(5000));
  });
});

describe('a game', () => {
  it('gives everyone a turn as the dragon, with three looks each', () => {
    const game = play();
    const dragons = new Set<PlayerId>();
    for (let turn = 1; turn <= 4; turn += 1) {
      expect(game.screen().turn).toBe(turn);
      dragons.add(game.dragon());
      game.pass(READY_MS);
      for (let look = 1; look <= LOOKS; look += 1) {
        expect(game.screen().look).toBe(look);
        game.pass(GRAB_MS + WAKE_MS + CAUGHT_MS);
      }
    }
    expect(dragons.size).toBe(4);
    expect(game.session.phase).toBe('final');
  });

  it('is played by bots, who grab, let go, snort and look', () => {
    const game = play(1, 4);
    let snorts = 0;
    let released = 0;
    for (let i = 0; i < 4000 && game.session.phase === 'playing'; i += 1) {
      game.pass(250);
      if (game.session.phase !== 'playing') break;
      snorts = Math.max(snorts, game.screen().snorts);
      released += game.screen().thieves.filter((t) => t.sack > 0).length;
    }
    expect(game.session.phase).toBe('final');
    expect(released).toBeGreaterThan(0);
    const scores = game.session.standings().filter((each) => each.bot);
    expect(scores.filter((each) => each.score > 0).length).toBeGreaterThan(1);
  });
});

describe('what a phone shows', () => {
  it('never tells a thief how long the dragon can wait', () => {
    const game = play();
    game.pass(READY_MS);
    const view = game.session.playerGame(game.thieves()[0]!)!;
    expect(Object.keys(view)).not.toContain('grabMs');
    expect(view.lookInMs).toBe(0);
    expect(view.snortsLeft).toBe(0);
  });
});
