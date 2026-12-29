import type { GameDefinition } from '@couch-chaos/core';
import { createBadAnswers, parsePrompts, type Prompt } from './index.ts';

/** A built-in prompt that a person left as it was in their own file keeps its ideas. */
function withIdeas(prompts: readonly Prompt[], builtIn: readonly Prompt[]): Prompt[] {
  return prompts.map((prompt) => {
    const same = builtIn.find(
      (other) =>
        other.id === prompt.id &&
        other.en === prompt.en &&
        other.de === prompt.de &&
        other['pt-BR'] === prompt['pt-BR'],
    );
    return prompt.ideas || !same?.ideas ? prompt : { ...prompt, ideas: same.ideas };
  });
}

export const definition: GameDefinition = {
  id: 'bad-answers',
  create(content) {
    const builtIn = parsePrompts(content);
    // The game reads this list each time it draws a prompt, so it is changed in place.
    const prompts = [...builtIn];
    return {
      module: createBadAnswers(prompts),
      useContent(json) {
        try {
          const next = json === null ? builtIn : withIdeas(parsePrompts(json), builtIn);
          prompts.splice(0, prompts.length, ...next);
          return { count: prompts.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
