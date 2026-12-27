import type { GameDefinition } from '@couch-chaos/core';
import { createHandsOffTheCake } from './index.ts';
import { parseTreats } from './treats.ts';

export const definition: GameDefinition = {
  id: 'hands-off-the-cake',
  create(content) {
    const builtIn = parseTreats(content);
    // The game reads this list each time it lays the table, so it is changed in place.
    const treats = [...builtIn];
    return {
      module: createHandsOffTheCake(treats),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseTreats(json);
          treats.splice(0, treats.length, ...next);
          return { count: treats.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
