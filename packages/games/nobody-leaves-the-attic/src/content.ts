/** Reads the story openings, chapter starts and haunted words. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

export const CHAPTERS = 5;
const MAX_TEXT = 200;
const MAX_WORD = 24;

export interface OpeningText {
  opening: string;
  /** The words each chapter starts with. */
  chapters: string[];
}

export type Opening = { id: string } & Record<Language, OpeningText>;
export type Word = Record<Language, string>;

export interface Content {
  openings: Opening[];
  words: Word[];
}

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Content {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as Partial<Record<keyof Content, unknown>>;
  const record = (value: unknown): Record<string, unknown> =>
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const line = (value: unknown, max: number, where: string): string => {
    const text = typeof value === 'string' && cleanText(value, max);
    if (!text) throw new Error(`${where}: a text is missing.`);
    return text;
  };
  const list = (value: unknown, least: number, what: string): unknown[] => {
    if (!Array.isArray(value) || value.length < least) {
      throw new Error(`The file needs at least ${least} ${what}.`);
    }
    return value;
  };
  const { openings, words } = record(data);
  const ids = new Set<string>();
  return {
    openings: list(openings, 1, 'openings').map((entry, i) => {
      const where = `Opening ${i + 1}`;
      const fields = record(entry);
      const id = line(fields.id, MAX_WORD * 2, where);
      if (ids.has(id)) throw new Error(`${where}: the id is used twice.`);
      ids.add(id);
      const opening = { id } as Opening;
      for (const language of LANGUAGES) {
        const text = record(fields[language]);
        const chapters = text.chapters;
        if (!Array.isArray(chapters) || chapters.length !== CHAPTERS) {
          throw new Error(`${where}: needs ${CHAPTERS} chapter starts.`);
        }
        opening[language] = {
          opening: line(text.opening, MAX_TEXT, where),
          chapters: chapters.map((chapter) => line(chapter, MAX_TEXT, where)),
        };
      }
      return opening;
    }),
    words: list(words, 4, 'words').map((entry, i) => {
      const fields = record(entry);
      const word = {} as Word;
      for (const language of LANGUAGES) {
        word[language] = line(fields[language], MAX_WORD, `Word ${i + 1}`);
      }
      return word;
    }),
  };
}
