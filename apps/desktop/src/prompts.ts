import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const PROMPTS_FILE = 'prompts.json';
/** What was written there last, to tell an untouched file from an edited one. */
export const PROMPTS_WRITTEN_FILE = 'prompts.built-in.json';

/**
 * The host's own copy of the prompts, which they may edit. It is written on the first start.
 * A later update of the built-in prompts replaces it only while it is still untouched.
 * Returns its text, or `problem` if it cannot be read.
 */
export function loadPrompts(folder: string, builtIn: string): { json?: string; problem?: string } {
  const file = join(folder, PROMPTS_FILE);
  const written = join(folder, PROMPTS_WRITTEN_FILE);
  try {
    const read = (path: string) => (existsSync(path) ? readFileSync(path, 'utf8') : null);
    const current = read(file);
    if (current === null || current === read(written)) {
      mkdirSync(folder, { recursive: true });
      writeFileSync(file, builtIn);
      writeFileSync(written, builtIn);
      return {};
    }
    return { json: current };
  } catch (error) {
    return { problem: promptProblem(folder, (error as Error).message) };
  }
}

export function promptProblem(folder: string, message: string): string {
  return `${join(folder, PROMPTS_FILE)}\n${message}\nThe built-in prompts are used.`;
}
