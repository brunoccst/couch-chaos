import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

async function lint(code: string): Promise<(string | null)[]> {
  const [result] = await new ESLint().lintText(code, { filePath: 'packages/core/src/index.ts' });
  return result!.messages.map((message) => message.ruleId);
}

describe('shared game code', () => {
  it.each([
    ["import 'node:fs';", 'no-restricted-imports'],
    ["import 'ws';", 'no-restricted-imports'],
    ['export const port = process.env.PORT;', 'no-restricted-globals'],
    ['export const now = Date.now();', 'no-restricted-properties'],
    ['export const roll = Math.random();', 'no-restricted-properties'],
  ])('rejects %s', async (code, rule) => {
    expect(await lint(code)).toContain(rule);
  });

  it('accepts relative and own-package imports', async () => {
    expect(await lint("import './players.ts';\nimport '@couch-chaos/protocol';")).toEqual([]);
  });
});
