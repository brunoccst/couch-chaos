/** When each game lets the player with the remote skip: only while nobody has anything to do. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Session, type GameDefinition } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import { GAMES } from './build-packages/games.ts';

/** Every stage a game can reach without anyone doing anything, and whether it can be skipped. */
const STAGES: Record<string, Record<string, boolean>> = {
  'bad-answers': { prompt: true, answer: false, results: true },
  'suspiciously-true': { choose: false, lie: false, guess: false, reveal: true },
  'thats-not-a-horse': { draw: false },
  'nobody-leaves-the-attic': { write: false, story: true },
  'couch-court': {
    evidence: false,
    prepare: false,
    prosecution: false,
    defence: false,
    vote: false,
    verdict: true,
  },
  'i-saw-everything': { ready: false, parade: false, testify: false, answer: false, reveal: true },
  'hands-off-the-cake': { announce: false, talk: false, grab: false, reveal: true },
  'that-wasnt-me': { write: false },
  'the-dragon-is-only-napping': { ready: true, grab: false, wake: false, caught: true },
  'it-was-straight-a-minute-ago': {
    wish: false,
    pick: false,
    drop: true,
    talk: false,
    guess: false,
    result: true,
  },
  'have-you-seen-this-monster': {
    ready: false,
    look: false,
    draw: false,
    guess: false,
    reveal: true,
    together: true,
  },
};

async function load(id: string) {
  const { folder, content } = GAMES[id]!;
  const root = join(import.meta.dirname, '..');
  const { definition } = (await import(join(root, folder, 'src/definition.ts'))) as {
    definition: GameDefinition;
  };
  return definition.create(readFileSync(join(root, content), 'utf8')).module;
}

describe('skipping from the remote', () => {
  it('covers every game', () => {
    expect(Object.keys(STAGES).sort()).toEqual(Object.keys(GAMES).sort());
  });

  it.each(Object.keys(GAMES))('%s', async (id) => {
    let secrets = 0;
    let seed = 0;
    const session = new Session(await load(id), {
      now: () => 0,
      random: () => (seed = (seed + 0.31) % 1),
      newSecret: () => `s${(secrets += 1)}`,
    });
    for (const name of ['Ana', 'Ben', 'Cleo']) session.join(name);
    session.start();
    // The introduction is always skippable.
    expect(session.skipIsHarmless()).toBe(true);
    session.skip(session.turn);

    const seen: Record<string, boolean> = {};
    for (let i = 0; i < 500 && session.phase === 'playing'; i += 1) {
      const { stage } = session.screenGame() as { stage: string };
      // As the stage begins, before a finished reveal waits for laughs.
      seen[stage] ??= session.skipIsHarmless();
      session.skip(session.turn);
    }
    expect(session.phase).toBe('final');
    expect(seen).toMatchObject(STAGES[id]!);
    for (const [stage, harmless] of Object.entries(seen)) {
      expect(harmless, stage).toBe(STAGES[id]![stage] ?? harmless);
    }
  });
});
