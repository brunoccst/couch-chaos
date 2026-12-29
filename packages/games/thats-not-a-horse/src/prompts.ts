/** Reads the list of things to draw. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

/** One limit for every title, so that length gives nothing away. */
export const MAX_TITLE_LENGTH = 55;

export interface PromptText {
  prompt: string;
  /** False titles of the game's own, for when players write too few. */
  decoys: string[];
  /** Ready-made titles for players who ask for one. */
  ideas?: string[];
}

export type Prompt = { id: string } & Record<Language, PromptText>;

/** Throws an Error that says what to fix. */
export function parsePrompts(json: string): Prompt[] {
  const data: unknown = JSON.parse(json.replace(/^\uFEFF/, ''));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The file must hold a list of at least one prompt.');
  }
  const ids = new Set<string>();
  return data.map((entry: unknown, i) => {
    const fail = (what: string): never => {
      throw new Error(`Prompt ${i + 1}: ${what}.`);
    };
    const record = (value: unknown): Record<string, unknown> =>
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
    const line = (value: unknown): string =>
      (typeof value === 'string' && cleanText(value, MAX_TITLE_LENGTH)) ||
      fail('a text is missing');
    const fields = record(entry);
    const { id } = fields;
    if (typeof id !== 'string' || id === '' || ids.has(id)) fail('the id is missing or used twice');
    ids.add(id as string);
    const prompt = { id } as Prompt;
    for (const language of LANGUAGES) {
      const { prompt: text, decoys, ideas } = record(fields[language]);
      if (!Array.isArray(decoys)) fail('the decoys are missing');
      prompt[language] = { prompt: line(text), decoys: (decoys as unknown[]).map(line) };
      if (Array.isArray(ideas)) prompt[language].ideas = (ideas as unknown[]).map(line);
    }
    return prompt;
  });
}
