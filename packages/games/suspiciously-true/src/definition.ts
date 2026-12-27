import type { GameDefinition } from '@couch-chaos/core';
import { parseFacts } from './facts.ts';
import { createSuspiciouslyTrue } from './index.ts';

export const definition: GameDefinition = {
  id: 'suspiciously-true',
  create(content) {
    const builtIn = parseFacts(content);
    // The game reads this list each time it draws a fact, so it is changed in place.
    const facts = [...builtIn];
    return {
      module: createSuspiciouslyTrue(facts),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseFacts(json);
          facts.splice(0, facts.length, ...next);
          return { count: facts.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
