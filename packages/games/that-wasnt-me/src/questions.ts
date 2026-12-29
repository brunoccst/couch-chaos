import type { Language } from '@couch-chaos/core';

export const MAX_ANSWER_LENGTH = 60;
const DECOYS = 3;

export interface QuestionText {
  question: string;
  /** Answers the game can slip in as if a player had written them. */
  decoys: string[];
  /** Ready-made answers offered to players. */
  ideas?: string[];
}

export interface Question extends Record<Language, QuestionText> {
  id: string;
}

export function parseQuestions(json: string): Question[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('This is not a JSON file.');
  }
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The file needs a list of questions.');
  }
  const ids = new Set<string>();
  return data.map((entry: unknown, i) => {
    const question = (entry ?? {}) as Record<string, unknown>;
    const fail = (what: string): never => {
      throw new Error(`Question ${i + 1} needs ${what}.`);
    };
    const text = (value: unknown, what: string): string =>
      typeof value === 'string' && value.trim() !== '' ? value.trim() : fail(what);
    const id = text(question.id, '"id"');
    if (ids.has(id)) throw new Error(`Two questions have the id "${id}".`);
    ids.add(id);
    const inLanguage = (language: Language): QuestionText => {
      const block = (question[language] ?? {}) as Record<string, unknown>;
      const decoys = block.decoys;
      if (!Array.isArray(decoys) || decoys.length < DECOYS) {
        fail(`${DECOYS} "decoys" in "${language}"`);
      }
      const answers = (values: unknown[], what: string): string[] =>
        values.map((value) => {
          const answer = text(value, `text in every ${what} of "${language}"`);
          return answer.length <= MAX_ANSWER_LENGTH
            ? answer
            : fail(`${what}s of at most ${MAX_ANSWER_LENGTH} characters`);
        });
      const parsed: QuestionText = {
        question: text(block.question, `a "question" in "${language}"`),
        decoys: answers(decoys as unknown[], 'decoy'),
      };
      if (block.ideas !== undefined) {
        if (!Array.isArray(block.ideas)) fail(`a list of "ideas" in "${language}"`);
        parsed.ideas = answers(block.ideas as unknown[], 'idea');
      }
      return parsed;
    };
    return { id, en: inLanguage('en'), de: inLanguage('de'), 'pt-BR': inLanguage('pt-BR') };
  });
}
