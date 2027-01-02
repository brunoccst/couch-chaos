/** Reads the names of the building sites, which are the words the game can be given. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

export type Site = Record<Language, string>;

/** At most this many towers are built in one game. */
export const MOST_TOWERS = 3;
const MAX_NAME = 40;

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Site[] {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as { sites?: unknown } | null;
  const list = data?.sites;
  if (!Array.isArray(list) || list.length < MOST_TOWERS) {
    throw new Error(`The file needs at least ${MOST_TOWERS} building sites.`);
  }
  return list.map((entry: unknown, i) => {
    const site = {} as Site;
    for (const language of LANGUAGES) {
      const value = (entry as Partial<Site> | null)?.[language];
      const text = typeof value === 'string' && cleanText(value, MAX_NAME);
      if (!text) throw new Error(`Entry ${i + 1} of the sites: a name is missing.`);
      site[language] = text;
    }
    return site;
  });
}
