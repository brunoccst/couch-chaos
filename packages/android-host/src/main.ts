/**
 * The host script of the shared content. The Android app loads it into its JavaScript engine,
 * and the desktop app into a context of its own, followed by the rules script of each game.
 */
import type { GameDefinition } from '@couch-chaos/core';
import { createBridge } from './index.ts';

const scope = globalThis as { couchChaosGames?: GameDefinition[] };
Object.assign(globalThis, { couchChaos: createBridge(() => scope.couchChaosGames ?? []) });
