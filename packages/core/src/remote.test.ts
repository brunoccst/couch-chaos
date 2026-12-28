import { describe, expect, it } from 'vitest';
import type { Player } from './lobby.ts';
import { holdRemote, leaveRemote, NO_REMOTE, passRemote, STAND_IN_MS } from './remote.ts';

const player = (id: string, connected = true): Player => ({
  id,
  name: id,
  rejoinToken: `token-${id}`,
  connected,
  seat: 0,
});

describe('the remote', () => {
  it('belongs to the first who joined', () => {
    expect(holdRemote(NO_REMOTE, [], 0).holder).toBeNull();
    expect(holdRemote(NO_REMOTE, [player('a'), player('b')], 0).holder).toBe('a');
  });

  it('stays with a holder who is away for a short while, then has a stand-in', () => {
    const players = [player('a', false), player('b', false), player('c')];
    const first = holdRemote(passRemote('a'), players, 1000);
    expect(first).toMatchObject({ holder: 'a', wakeAt: 1000 + STAND_IN_MS });
    const still = holdRemote(first.remote, players, 1000 + STAND_IN_MS - 1);
    expect(still.holder).toBe('a');
    const later = holdRemote(still.remote, players, 1000 + STAND_IN_MS);
    expect(later).toMatchObject({ holder: 'c', wakeAt: null });
    // Back again, it is theirs at once.
    const back = holdRemote(later.remote, [player('a'), player('c')], 40_000);
    expect(back).toMatchObject({ holder: 'a', remote: { awaySince: null } });
  });

  it('finds a stand-in after the owner in joining order', () => {
    const players = [player('a'), player('b', false), player('c')];
    const away = { owner: 'b', awaySince: 0 };
    expect(holdRemote(away, players, STAND_IN_MS).holder).toBe('c');
  });

  it('goes to the next in line when its owner is removed', () => {
    const players = [player('a'), player('b'), player('c', false), player('d')];
    expect(leaveRemote(passRemote('b'), players, 'b').owner).toBe('d');
    expect(leaveRemote(passRemote('b'), players, 'a').owner).toBe('b');
    expect(leaveRemote(passRemote('a'), [player('a')], 'a')).toEqual(NO_REMOTE);
  });
});
