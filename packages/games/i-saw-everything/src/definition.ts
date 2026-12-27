import type { GameDefinition } from '@couch-chaos/core';
import { KINDS, parseContent } from './content.ts';
import { createParade } from './index.ts';

export const definition: GameDefinition = {
  id: 'i-saw-everything',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads these lists each time, so they are changed in place.
    const live = parseContent(content);
    return {
      module: createParade(live),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          for (const kind of KINDS) live[kind].splice(0, live[kind].length, ...next[kind]);
          return { count: live.figures.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
