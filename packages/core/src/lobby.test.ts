import { describe, expect, it } from 'vitest';
import { claim, join, MAX_PLAYERS, setConnected, type Player } from './lobby.ts';
import { cleanName, freeVariation, MAX_NAME_LENGTH } from './names.ts';

let counter = 0;
const secret = () => `secret-${(counter += 1)}`;

function joined(...names: string[]): Player[] {
  return names.reduce<Player[]>((players, name) => {
    const result = join(players, name, secret);
    if (!result.ok) throw new Error(result.code);
    return result.players;
  }, []);
}

describe('names', () => {
  it('trims, collapses spaces and drops invisible characters', () => {
    expect(cleanName('  Ana \t  Maria\u202e ')).toBe('Ana Maria');
  });

  it('rejects a name with nothing visible', () => {
    expect(cleanName(' \u200b ')).toBeNull();
  });

  it('limits length without splitting characters', () => {
    expect(cleanName('🎉'.repeat(30))).toBe('🎉'.repeat(MAX_NAME_LENGTH));
  });

  it('suggests the next free variation within the limit', () => {
    expect(freeVariation('Ana', ['Ana', 'ana 2'])).toBe('Ana 3');
    expect(freeVariation('x'.repeat(16), [])).toBe(`${'x'.repeat(14)} 2`);
  });
});

describe('joining', () => {
  it('adds a connected player with an id and a token', () => {
    const [player] = joined('Ana');
    expect(player).toMatchObject({ name: 'Ana', connected: true });
    expect(player!.id).not.toBe(player!.rejoinToken);
  });

  it('refuses a name in use, ignoring capitals and extra spaces', () => {
    expect(join(joined('Ana Maria'), ' ana   MARIA ', secret)).toEqual({
      ok: false,
      code: 'name-taken',
      suggestion: 'ana MARIA 2',
    });
  });

  it('says when the holder of the name is disconnected', () => {
    const players = joined('Ana');
    const away = setConnected(players, players[0]!.id, false);
    expect(join(away, 'ana', secret)).toMatchObject({ ok: false, code: 'name-away' });
  });

  it(`refuses player ${MAX_PLAYERS + 1}, even when seats are disconnected`, () => {
    const players = joined(...Array.from({ length: MAX_PLAYERS }, (_, i) => `P${i}`));
    const away = setConnected(players, players[0]!.id, false);
    expect(join(away, 'Zoe', secret)).toMatchObject({ ok: false, code: 'game-full' });
  });
});

describe('claiming a seat', () => {
  it('gives a disconnected seat back with a new token', () => {
    const players = joined('Ana');
    const away = setConnected(players, players[0]!.id, false);
    const result = claim(away, 'ANA', secret);
    expect(result?.player).toMatchObject({ id: players[0]!.id, name: 'Ana', connected: true });
    expect(result?.player.rejoinToken).not.toBe(players[0]!.rejoinToken);
  });

  it('refuses to take a connected player’s seat', () => {
    expect(claim(joined('Ana'), 'Ana', secret)).toBeNull();
  });
});
