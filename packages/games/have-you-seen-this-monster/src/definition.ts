import type { GameDefinition } from '@couch-chaos/core';
import { parseContent } from './content.ts';
import { createMonster } from './index.ts';

export const definition: GameDefinition = {
  id: 'have-you-seen-this-monster',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads this list each time, so it is changed in place.
    const names = [...builtIn];
    return {
      module: createMonster(names),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          names.splice(0, names.length, ...next);
          return { count: names.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
