import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// A script that .gitignore swallows works on the machine that wrote it and is missing in CI.
test('every script a workflow runs is in the repository', () => {
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n');
  const run = readdirSync('.github/workflows').flatMap((file) =>
    [...readFileSync(`.github/workflows/${file}`, 'utf8').matchAll(/\bbash (tools\/\S+\.sh)/g)].map(
      (match) => match[1],
    ),
  );
  expect(run.length).toBeGreaterThan(0);
  expect(run.filter((path) => !tracked.includes(path!))).toEqual([]);
});
