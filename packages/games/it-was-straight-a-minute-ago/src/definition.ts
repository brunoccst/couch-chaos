import type { GameDefinition } from '@couch-chaos/core';
import { parseContent } from './content.ts';
import { createTower } from './index.ts';

export const definition: GameDefinition = {
  id: 'it-was-straight-a-minute-ago',
  create(content) {
    const builtIn = parseContent(content);
    // The game reads this list each time, so it is changed in place.
    const sites = [...builtIn];
    return {
      module: createTower(sites),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseContent(json);
          sites.splice(0, sites.length, ...next);
          return { count: sites.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
