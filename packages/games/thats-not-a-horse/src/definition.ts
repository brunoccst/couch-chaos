import type { GameDefinition } from '@couch-chaos/core';
import { createThatsNotAHorse } from './index.ts';
import { parsePrompts } from './prompts.ts';

export const definition: GameDefinition = {
  id: 'thats-not-a-horse',
  create(content) {
    const builtIn = parsePrompts(content);
    // The game reads this list each time it draws prompts, so it is changed in place.
    const prompts = [...builtIn];
    return {
      module: createThatsNotAHorse(prompts),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parsePrompts(json);
          prompts.splice(0, prompts.length, ...next);
          return { count: prompts.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
