/** Reads the names of the caves, which are the only words the game can be given. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

export type Cave = Record<Language, string>;

/** At most this many dragons have their turn in one game. */
export const MOST_TURNS = 8;
const MAX_NAME = 40;

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Cave[] {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as { caves?: unknown } | null;
  const list = data?.caves;
  if (!Array.isArray(list) || list.length < MOST_TURNS) {
    throw new Error(`The file needs at least ${MOST_TURNS} caves.`);
  }
  return list.map((entry: unknown, i) => {
    const cave = {} as Cave;
    for (const language of LANGUAGES) {
      const value = (entry as Partial<Cave> | null)?.[language];
      const text = typeof value === 'string' && cleanText(value, MAX_NAME);
      if (!text) throw new Error(`Entry ${i + 1} of the caves: a name is missing.`);
      cave[language] = text;
    }
    return cave;
  });
}
