import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Session } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import { createThatWasntMe, framesFor, GAME, parseQuestions, type State } from './index.ts';

const questions = parseQuestions(
  readFileSync(
    join(import.meta.dirname, '../../../../content/that-wasnt-me/questions.json'),
    'utf8',
  ),
);

function start(names = ['Ana', 'Ben', 'Cleo']) {
  let seed = 0;
  let secrets = 0;
  const session = new Session(createThatWasntMe(questions), {
    now: () => 0,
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
  const command = (i: number, body: object) =>
    session.command(ids[i]!, { ...body, question: state().question });
  return {
    session,
    ids,
    state,
    command,
    screen: () => session.screenGame()!,
    phone: (i: number) => session.playerGame(ids[i]!)!,
    write: () => names.forEach((name, i) => command(i, { kind: 'answer', text: `from ${name}` })),
    cardBy: (author: string | null) => state().answers.find((answer) => answer.author === author)!,
    skip: () => session.skip(session.turn),
    score: (i: number) => session.standings().find((standing) => standing.id === ids[i])!.score,
  };
}

describe('the questions', () => {
  it('are 60, each in three languages with three made-up answers', () => {
    expect(questions).toHaveLength(60);
    for (const question of questions) {
      for (const language of ['en', 'de', 'pt-BR'] as const) {
        const { decoys } = question[language];
        expect(decoys, question.id).toHaveLength(3);
        expect(new Set(decoys).size, question.id).toBe(3);
      }
    }
  });
});

describe('framing', () => {
  it('frames everyone exactly once and nobody themselves', () => {
    let seed = 0;
    const players = ['a', 'b', 'c', 'd', 'e'];
    const frames = framesFor(players, () => (seed = (seed + 0.43) % 1));
    expect(Object.values(frames).sort()).toEqual(players);
    for (const [writer, target] of Object.entries(frames)) expect(target).not.toBe(writer);
  });
});

describe('a question', () => {
  it('adds an answer of its own for a small group only', () => {
    const small = start();
    small.write();
    expect(small.screen()).toMatchObject({ stage: 'match', fake: true });
    expect(small.screen().cards).toHaveLength(4);
    const large = start(['Ana', 'Ben', 'Cleo', 'Dan', 'Eva']);
    large.write();
    expect(large.screen().fake).toBe(false);
    expect(large.screen().cards).toHaveLength(5);
  });

  it('shows no authors before they are unmasked', () => {
    const game = start();
    game.write();
    expect(JSON.stringify(game.screen().cards)).not.toContain('author');
    game.skip();
    expect(game.screen().cards.every((card) => card.result === null)).toBe(true);
  });

  it('scores right matches and blame put on the framed friend', () => {
    const game = start();
    const { frames } = game.state();
    game.write();
    const [ana] = game.ids as [string];
    const anas = game.cardBy(ana);
    const fake = game.cardBy(null);
    const framed = game.ids.indexOf(frames[ana]!);
    const other = 3 - framed;
    // One falls for the frame, the other sees through it and spots the game's answer too.
    game.command(other, { kind: 'match', answerId: anas.id, who: frames[ana]! });
    game.command(framed, { kind: 'match', answerId: anas.id, who: ana });
    game.command(framed, { kind: 'match', answerId: fake.id, who: GAME });
    game.command(0, { kind: 'done' });
    game.command(1, { kind: 'done' });
    expect(game.screen().stage).toBe('match');
    game.command(2, { kind: 'done' });
    expect(game.screen().stage).toBe('reveal');
    game.skip();
    expect(game.score(0)).toBe(100);
    expect(game.score(framed)).toBe(200);
    expect(game.score(other)).toBe(0);
  });

  it('refuses matching oneself or one’s own answer', () => {
    const game = start();
    game.write();
    const [ana, ben] = game.ids as [string, string];
    expect(game.command(0, { kind: 'match', answerId: game.cardBy(ana).id, who: ben })).toBe(false);
    expect(game.command(0, { kind: 'match', answerId: game.cardBy(ben).id, who: ana })).toBe(false);
  });

  it('is passed over if nobody writes, and the game ends after the last', () => {
    const game = start();
    for (let question = 1; question <= 5; question += 1) game.skip();
    expect(game.session.phase).toBe('final');
  });

  it('forgets a removed player’s answer', () => {
    const game = start(['Ana', 'Ben', 'Cleo', 'Dan', 'Eva']);
    game.write();
    game.session.remove(game.ids[4]!);
    expect(game.screen().cards).toHaveLength(4);
  });
});

describe('answers to suggest', () => {
  it('offers three to each player, different ones, until they have answered', () => {
    const game = start();
    const lists = game.ids.map((_, i) => game.phone(i).ideas as string[]);
    for (const list of lists) expect(list).toHaveLength(3);
    expect(new Set(lists.flat()).size).toBe(9);
    game.command(0, { kind: 'answer', text: lists[0]![0]! });
    expect(game.phone(0).ideas).toEqual([]);
    expect(JSON.stringify(game.screen())).not.toContain(lists[1]![0]!);
  });
});
