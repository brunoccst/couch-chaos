/** The prompts that come with the game. A host may edit a copy of them. */
import starterPrompts from '../../../../content/prompts.json' with { type: 'json' };
import { parsePrompts, type Prompt } from './prompts.ts';

export const STARTER_PROMPTS: readonly Prompt[] = parsePrompts(JSON.stringify(starterPrompts));
