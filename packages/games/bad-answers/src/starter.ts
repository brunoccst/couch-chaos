/** The prompts that come with the game. A host may edit a copy of them. */
import starterPrompts from '../../../../content/prompts.json' with { type: 'json' };
import type { Prompt } from './index.ts';

export const STARTER_PROMPTS: readonly Prompt[] = starterPrompts;
