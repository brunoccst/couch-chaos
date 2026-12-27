import type { GameDefinition } from '@couch-chaos/core';
import { parseContent } from './content.ts';
import { createAttic } from './index.ts';

export const definition: GameDefinition = {
  id: 'nobody-leaves-the-attic',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads these lists each time, so they are changed in place.
    const live = { openings: [...builtIn.openings], words: [...builtIn.words] };
    return {
      module: createAttic(live),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          live.openings.splice(0, live.openings.length, ...next.openings);
          live.words.splice(0, live.words.length, ...next.words);
          return { count: live.openings.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
