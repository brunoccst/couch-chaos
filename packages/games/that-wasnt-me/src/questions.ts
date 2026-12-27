import type { Language } from '@couch-chaos/core';

export const MAX_ANSWER_LENGTH = 60;
const DECOYS = 3;

export interface QuestionText {
  question: string;
  /** Answers the game can slip in as if a player had written them. */
  decoys: string[];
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
      return {
        question: text(block.question, `a "question" in "${language}"`),
        decoys: (decoys as unknown[]).map((decoy) => {
          const answer = text(decoy, `text in every decoy of "${language}"`);
          return answer.length <= MAX_ANSWER_LENGTH
            ? answer
            : fail(`decoys of at most ${MAX_ANSWER_LENGTH} characters`);
        }),
      };
    };
    return { id, en: inLanguage('en'), de: inLanguage('de'), 'pt-BR': inLanguage('pt-BR') };
  });
}
