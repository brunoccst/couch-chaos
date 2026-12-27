/** The script that a host loads to run this game. */
import type { GameDefinition } from '@couch-chaos/core';
import { definition } from './definition.ts';

const scope = globalThis as { couchChaosGames?: GameDefinition[] };
(scope.couchChaosGames ??= []).push(definition);
