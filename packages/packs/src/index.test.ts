import { describe, expect, it } from 'vitest';
import { gamePath, isSafeName, parseList, parseManifest, select, type Candidate } from './index.ts';

const of = (id: string, version: number, over = {}): Candidate<string> => ({
  manifest: { id, version, shell: 1, content: 1, ...over },
  where: `${id}-${version}`,
});
const chosen = (candidates: Candidate<string>[]) => {
  const found = select(candidates, 1);
  return found && [found.content.where, ...found.games.map((game) => game.where)];
};

describe('choosing packages', () => {
  it('takes the newest of each that fits', () => {
    expect(chosen([of('content', 1), of('content', 3), of('quiz', 2), of('quiz', 1)])).toEqual([
      'content-3',
      'quiz-2',
    ]);
  });

  it('leaves out what needs a newer app or other shared content', () => {
    const packages = [
      of('content', 1),
      of('content', 2, { shell: 2 }),
      of('quiz', 1),
      of('quiz', 2, { content: 2 }),
    ];
    expect(chosen(packages)).toEqual(['content-1', 'quiz-1']);
  });

  it('needs shared content', () => {
    expect(chosen([of('quiz', 1)])).toBeNull();
  });
});

describe('a manifest', () => {
  it('is read, or refused', () => {
    const good = { id: 'bad-answers', version: 4, shell: 1, content: 1 };
    expect(parseManifest(JSON.stringify(good))).toEqual(good);
    for (const bad of [{ ...good, id: '../x' }, { ...good, version: -1 }, { id: 'a' }, 3]) {
      expect(parseManifest(JSON.stringify(bad))).toBeNull();
    }
    expect(parseManifest('{')).toBeNull();
    expect(gamePath(good)).toBe('/games/bad-answers/4/');
  });
});

describe('a list of updates', () => {
  const entry = {
    id: 'content',
    version: 2,
    shell: 1,
    content: 1,
    size: 3,
    sha256: 'a'.repeat(64),
  };

  it('is read, or refused', () => {
    const list = { issued: 5, packages: [entry] };
    expect(parseList(JSON.stringify(list))).toEqual(list);
    for (const bad of [{}, { issued: 5, packages: [{ ...entry, sha256: 'x' }] }]) {
      expect(parseList(JSON.stringify(bad))).toBeNull();
    }
  });

  it('cannot name files outside a package', () => {
    expect(isSafeName('web/assets/a-B_1.mp3')).toBe(true);
    for (const bad of ['../x', 'a/../b', '/etc/passwd', 'a\\b', '', 'a//b']) {
      expect(isSafeName(bad), bad).toBe(false);
    }
  });
});
