/** Reads the names of the missing monsters, which are the only words the game can be given. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

export type Name = Record<Language, string>;

/** At most this many monsters are looked for in one game. */
export const MOST_MONSTERS = 8;
const MAX_NAME = 30;

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Name[] {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as { monsters?: unknown } | null;
  const list = data?.monsters;
  if (!Array.isArray(list) || list.length < MOST_MONSTERS) {
    throw new Error(`The file needs at least ${MOST_MONSTERS} monsters.`);
  }
  return list.map((entry: unknown, i) => {
    const name = {} as Name;
    for (const language of LANGUAGES) {
      const value = (entry as Partial<Name> | null)?.[language];
      const text = typeof value === 'string' && cleanText(value, MAX_NAME);
      if (!text) throw new Error(`Entry ${i + 1} of the monsters: a name is missing.`);
      name[language] = text;
    }
    return name;
  });
}
