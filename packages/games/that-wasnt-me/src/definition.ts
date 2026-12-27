import type { GameDefinition } from '@couch-chaos/core';
import { createThatWasntMe } from './index.ts';
import { parseQuestions } from './questions.ts';

export const definition: GameDefinition = {
  id: 'that-wasnt-me',
  create(content) {
    const builtIn = parseQuestions(content);
    // The game reads this list each time it draws a question, so it is changed in place.
    const questions = [...builtIn];
    return {
      module: createThatWasntMe(questions),
      useContent(json) {
        try {
          const next = json === null ? builtIn : parseQuestions(json);
          questions.splice(0, questions.length, ...next);
          return { count: questions.length };
        } catch (error) {
          return { error: (error as Error).message };
        }
      },
    };
  },
};
