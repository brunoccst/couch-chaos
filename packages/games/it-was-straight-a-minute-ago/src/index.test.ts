import { Session } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import SITES from '../../../../content/it-was-straight-a-minute-ago/sites.json' with { type: 'json' };
import { definition } from './definition.ts';
import { allWishes, FLOORS, lean, limitFor, met, type Piece } from './wishes.ts';
import type { PlayerGame, ScreenGame } from './index.ts';
import { TEXTS, wishText } from './texts.ts';

const piece = (kind: Piece['kind'], side: Piece['side']): Piece => ({ kind, side });

describe('the tower', () => {
  it('leans by weight and side', () => {
    expect(lean([[piece('piano', 'right'), piece('lamp', 'left')], [piece('sofa', 'left')]])).toBe(
      0,
    );
  });

  it('knows which wishes came true', () => {
    const floors = [[piece('piano', 'left'), piece('piano', 'left')]];
    expect(met({ type: 'side', kind: 'piano', side: 'left', count: 2 }, floors)).toBe(true);
    expect(met({ type: 'side', kind: 'piano', side: 'right', count: 2 }, floors)).toBe(false);
    expect(met({ type: 'total', kind: 'piano', count: 3 }, floors)).toBe(false);
    expect(met({ type: 'heavy', side: 'left' }, floors)).toBe(true);
    expect(met({ type: 'level' }, floors)).toBe(false);
    expect(met({ type: 'top', kind: 'piano' }, floors)).toBe(false);
    const full = Array.from({ length: FLOORS }, (_, i) =>
      i === FLOORS - 1 ? [piece('sofa', 'left')] : [],
    );
    expect(met({ type: 'top', kind: 'sofa' }, full)).toBe(true);
  });

  it('has a different sentence for every wish, and enough for a full room', () => {
    for (let players = 3; players <= 8; players += 1) {
      const wishes = allWishes(players);
      expect(wishes.length).toBeGreaterThanOrEqual(players + 2);
      for (const language of Object.keys(TEXTS) as (keyof typeof TEXTS)[]) {
        const texts = wishes.map((wish) => wishText(wish, language));
        expect(new Set(texts).size).toBe(texts.length);
        for (const text of texts) expect(text).not.toContain('{');
      }
    }
  });
});

const game = (names = ['Ana', 'Ben', 'Cleo']) => {
  let seed = 0;
  let secrets = 0;
  const session = new Session(definition.create(JSON.stringify(SITES)).module, {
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
  const screen = () => session.screenGame() as ScreenGame;
  const phone = (id: string) => session.playerGame(id) as PlayerGame;
  const send = (id: string, body: Record<string, unknown>) => {
    const { tower, floor } = screen();
    return session.command(id, { tower, floor, ...body });
  };
  const skip = () => session.skip(session.turn);
  /** Everyone adds the first thing offered, to alternating sides. */
  const placeAll = () =>
    ids.forEach((id, i) => send(id, { kind: 'place', offer: 0, side: i % 2 ? 'right' : 'left' }));
  return { session, ids, screen, phone, send, skip, placeAll };
};

describe('a round', () => {
  it('gives each a wish of their own, and someone else’s to guess', () => {
    const { ids, phone } = game();
    const wishes = ids.map((id) => JSON.stringify(phone(id).wish));
    expect(new Set(wishes).size).toBe(ids.length);
    for (const id of ids) {
      const mine = phone(id);
      const others = ids.filter((other) => other !== id);
      expect(mine.choices).toHaveLength(3);
      const right = others.filter((other) =>
        mine.choices.some((c) => JSON.stringify(c) === JSON.stringify(phone(other).wish)),
      );
      // Exactly one of the three belongs to anyone, and that is the one to guess.
      expect(right).toHaveLength(1);
    }
    expect(new Set(ids.map((id) => phone(id).target)).size).toBe(ids.length);
  });

  it('drops without names, talks before the top floor and scores at the end', () => {
    const { ids, screen, phone, send, skip, placeAll } = game();
    expect(screen().stage).toBe('wish');
    skip();
    for (let floor = 1; floor <= FLOORS; floor += 1) {
      expect(screen().stage).toBe('pick');
      placeAll();
      expect(screen().stage).toBe('drop');
      expect(screen().floors[floor - 1]).toHaveLength(ids.length);
      expect(JSON.stringify(screen())).not.toContain(ids[0]!.concat('":{"kind'));
      if (screen().fallen) return;
      skip();
      if (floor === FLOORS - 1) {
        expect(screen().stage).toBe('talk');
        expect(phone(ids[0]!).lines).toHaveLength(3);
        skip();
        expect(screen().stage).toBe('guess');
        for (const id of ids) send(id, { kind: 'guess', wish: 0 });
      }
    }
    expect(screen().stage).toBe('result');
    const results = screen().results!;
    for (const result of results) {
      const right = phone(result.id).result!.right;
      expect(result.points).toBe((result.met ? 200 : 0) + (right ? 100 : 0));
    }
  });

  it('ends the tower at once when it falls, and nobody scores', () => {
    const { ids, screen, phone, send, skip } = game([
      'Ana',
      'Ben',
      'Cleo',
      'Dan',
      'Eva',
      'Fil',
      'Gil',
      'Hana',
    ]);
    skip();
    while (screen().stage === 'pick') {
      for (const id of ids) send(id, { kind: 'place', offer: 0, side: 'left' });
      expect(screen().stage).toBe('drop');
      skip();
      while (screen().stage === 'talk' || screen().stage === 'guess') skip();
    }
    expect(screen().stage).toBe('result');
    expect(screen().fallen).toBe(true);
    expect(Math.abs(lean(screen().floors))).toBeGreaterThan(limitFor(8));
    for (const result of screen().results!) expect(result.points).toBe(0);
    expect(phone(ids[0]!).result!.points).toBe(0);
  });
});
