import type { GameDefinition } from '@couch-chaos/core';
import { createBadAnswers, parsePrompts } from './index.ts';

export const definition: GameDefinition = {
  id: 'bad-answers',
  create(content) {
    const builtIn = parsePrompts(content);
    // The game reads this list each time it draws a prompt, so it is changed in place.
    const prompts = [...builtIn];
    return {
      module: createBadAnswers(prompts),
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
