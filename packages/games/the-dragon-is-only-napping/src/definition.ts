import type { GameDefinition } from '@couch-chaos/core';
import { parseContent } from './content.ts';
import { createDragon } from './index.ts';

export const definition: GameDefinition = {
  id: 'the-dragon-is-only-napping',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads this list each time, so it is changed in place.
    const caves = [...builtIn];
    return {
      module: createDragon(caves),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          caves.splice(0, caves.length, ...next);
          return { count: caves.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
