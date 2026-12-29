import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Session } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import { createHandsOffTheCake, parseTreats, tableValues, type State } from './index.ts';

const treats = parseTreats(
  readFileSync(
    join(import.meta.dirname, '../../../../content/hands-off-the-cake/treats.json'),
    'utf8',
  ),
);

function start(names = ['Ana', 'Ben', 'Cleo']) {
  let now = 0;
  let seed = 0;
  let secrets = 0;
  const session = new Session(createHandsOffTheCake(treats), {
    now: () => now,
    random: () => (seed = (seed + 0.31) % 1),
    newSecret: () => `s${(secrets += 1)}`,
  });
  const ids = names.map((name) => {
    const joined = session.join(name);
    if (!joined.ok) throw new Error(joined.code);
    return joined.player.id;
  });
  session.start();
  session.skip(session.turn);
  const state = () => session.snapshot().game as State;
  return {
    session,
    ids,
    state,
    screen: () => session.screenGame()!,
    phone: (i: number) => session.playerGame(ids[i]!)!,
    announce: (i: number, treat: string) =>
      session.command(ids[i]!, { kind: 'announce', round: state().round, treat }),
    grab: (i: number, treat: string, fork = false) =>
      session.command(ids[i]!, { kind: 'grab', round: state().round, treat, fork }),
    skip: () => session.skip(session.turn),
    pass(ms: number) {
      now += ms;
      session.wake();
    },
  };
}

const score = (game: ReturnType<typeof start>, i: number) =>
  game.session.standings().find((standing) => standing.id === game.ids[i])!.score;

describe('the table', () => {
  it('has 20 treats', () => {
    expect(treats).toHaveLength(20);
  });

  it('runs from 100 to 300 points', () => {
    expect(tableValues(3)).toEqual([100, 200, 300]);
    for (let count = 3; count <= 8; count += 1) {
      const values = tableValues(count);
      expect(values).toHaveLength(count);
      expect([values[0], values.at(-1)]).toEqual([100, 300]);
      expect(values.every((value) => value % 50 === 0)).toBe(true);
    }
  });

  it('has as many different treats as players', () => {
    const game = start(['Ana', 'Ben', 'Cleo', 'Dan', 'Eva']);
    expect(new Set(game.screen().table.map((treat) => treat.id)).size).toBe(5);
  });
});

describe('a round', () => {
  it('keeps announcements until all are in, and grabs until the reveal', () => {
    const game = start();
    const [a, b] = game.screen().table;
    game.announce(0, a!.id);
    expect(game.screen().announced).toEqual({});
    expect(game.screen().done).toEqual([game.ids[0]]);
    game.announce(1, a!.id);
    game.announce(2, b!.id);
    expect(game.screen().stage).toBe('talk');
    expect(Object.keys(game.screen().announced)).toHaveLength(3);
    // Nobody grabs while the others are still talking.
    expect(game.grab(0, a!.id)).toBe(false);
    game.pass(20_000);
    game.grab(0, a!.id);
    expect(game.screen().results).toBeNull();
    expect(game.phone(1).grabbed).toBeNull();
  });

  it('gives a treat to the only one who grabbed it, and squashes it between two', () => {
    const game = start();
    const [a, b] = game.screen().table;
    game.announce(0, a!.id);
    game.skip();
    game.skip();
    const craved = game.phone(0).craving === a!.id;
    game.grab(0, a!.id);
    game.grab(1, b!.id);
    game.grab(2, b!.id);
    expect(game.screen().stage).toBe('reveal');
    expect(score(game, 0)).toBe(a!.value * (craved ? 2 : 1) + 50);
    expect(score(game, 1)).toBe(0);
    expect(score(game, 2)).toBe(0);
    const squashed = game.screen().results!.find((result) => result.treat === b!.id)!;
    expect(squashed).toMatchObject({ winner: null, points: 0 });
    expect(squashed.grabbers).toHaveLength(2);
  });

  it('lets one fork win a squabble, once per game', () => {
    const game = start();
    let [a] = game.screen().table;
    game.skip();
    game.skip();
    game.grab(0, a!.id, true);
    game.grab(1, a!.id);
    game.grab(2, a!.id);
    expect(game.screen().results!.find((r) => r.treat === a!.id)!.winner).toBe(game.ids[0]);
    game.skip();
    [a] = game.screen().table;
    game.skip();
    game.skip();
    expect(game.phone(0).hasFork).toBe(false);
    game.grab(0, a!.id, true);
    game.grab(1, a!.id);
    expect(game.phone(0).forked).toBe(false);
  });

  it('squashes a treat that two forks fight over', () => {
    const game = start();
    const [a] = game.screen().table;
    game.skip();
    game.skip();
    game.grab(0, a!.id, true);
    game.grab(1, a!.id, true);
    game.grab(2, a!.id);
    expect(game.screen().results!.find((r) => r.treat === a!.id)!.winner).toBeNull();
    expect(game.phone(1).hasFork).toBe(false);
  });

  it('counts double in the last round and then ends', () => {
    const game = start();
    for (let round = 1; round < 8; round += 1) {
      for (let stage = 0; stage < 4; stage += 1) game.skip();
    }
    expect(game.screen()).toMatchObject({ round: 8, double: true });
    const [a] = game.screen().table;
    game.skip();
    game.skip();
    const craved = game.phone(0).craving === a!.id;
    game.grab(0, a!.id);
    game.skip();
    expect(score(game, 0)).toBe(a!.value * (craved ? 2 : 1) * 2);
    game.skip();
    expect(game.session.phase).toBe('final');
  });

  it('does not wait for a player who was removed, and seats joiners next round', () => {
    const game = start(['Ana', 'Ben', 'Cleo', 'Dan']);
    const [a] = game.screen().table;
    for (const i of [0, 1, 2]) game.announce(i, a!.id);
    game.session.remove(game.ids[3]!);
    expect(game.screen().stage).toBe('talk');
    const joined = game.session.join('Eva');
    if (!joined.ok) throw new Error(joined.code);
    expect(game.session.playerGame(joined.player.id)!.waiting).toBe(true);
  });
});

describe('lines to say', () => {
  it('offers three to each player while everyone talks, different ones', () => {
    const game = start();
    expect(game.phone(0).lines).toEqual([]);
    const treat = game.screen().table[0]!.id;
    game.ids.forEach((_, i) => game.announce(i, treat));
    const lines = game.ids.flatMap((_, i) => game.phone(i).lines.map((line) => line.en));
    expect(lines).toHaveLength(9);
    expect(new Set(lines).size).toBe(9);
    expect(game.phone(0).lines[0]!.de).not.toBe(game.phone(0).lines[0]!.en);
    game.skip();
    expect(game.phone(0).lines).toEqual([]);
  });
});
