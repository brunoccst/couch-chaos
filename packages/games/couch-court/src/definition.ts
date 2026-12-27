import type { GameDefinition } from '@couch-chaos/core';
import { parseContent } from './content.ts';
import { createCourt } from './index.ts';

export const definition: GameDefinition = {
  id: 'couch-court',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads these lists each time, so they are changed in place.
    const live = { charges: [...builtIn.charges], objects: [...builtIn.objects] };
    return {
      module: createCourt(live),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          live.charges.splice(0, live.charges.length, ...next.charges);
          live.objects.splice(0, live.objects.length, ...next.objects);
          return { count: live.charges.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
