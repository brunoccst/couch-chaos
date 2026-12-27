import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parsePrompts, STARTER_PROMPTS, type Prompt } from '@couch-chaos/host-runtime';

export const PROMPTS_FILE = 'prompts.json';

/**
 * The host's own copy of the prompts, which they may edit. It is written on the first start
 * and never overwritten. If it cannot be used, the built-in prompts are, and `problem` says why.
 */
export function loadPrompts(folder: string): { prompts?: Prompt[]; problem?: string } {
  const file = join(folder, PROMPTS_FILE);
  try {
    if (!existsSync(file)) {
      mkdirSync(folder, { recursive: true });
      writeFileSync(file, `${JSON.stringify(STARTER_PROMPTS, null, 2)}\n`);
    }
    return { prompts: parsePrompts(readFileSync(file, 'utf8')) };
  } catch (error) {
    return { problem: `${file}\n${(error as Error).message}\nThe built-in prompts are used.` };
  }
}
