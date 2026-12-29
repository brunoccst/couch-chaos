/** Reads the charges and the spare objects. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

const MAX_CHARGE = 160;
export const MAX_OBJECT_LENGTH = 30;
/** Both lawyers can be given only spares. */
const LEAST_SPARES = 6;

export type Phrase = Record<Language, string>;

export interface Content {
  charges: Phrase[];
  objects: Phrase[];
  /** More objects, only ever offered to the jury as ideas. */
  ideas?: Phrase[];
}

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Content {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as Record<string, unknown> | null;
  const phrases = (value: unknown, least: number, max: number, what: string): Phrase[] => {
    if (!Array.isArray(value) || value.length < least) {
      throw new Error(`The file needs at least ${least} ${what}.`);
    }
    return value.map((entry: unknown, i) => {
      const phrase = {} as Phrase;
      for (const language of LANGUAGES) {
        const text = (entry as Partial<Phrase> | null)?.[language];
        const cleaned = typeof text === 'string' && cleanText(text, max);
        if (!cleaned) throw new Error(`Entry ${i + 1} of the ${what}: a text is missing.`);
        phrase[language] = cleaned;
      }
      return phrase;
    });
  };
  const content: Content = {
    charges: phrases(data?.charges, 1, MAX_CHARGE, 'charges'),
    objects: phrases(data?.objects, LEAST_SPARES, MAX_OBJECT_LENGTH, 'objects'),
  };
  if (data?.ideas !== undefined) {
    content.ideas = phrases(data.ideas, 0, MAX_OBJECT_LENGTH, 'ideas');
  }
  return content;
}
