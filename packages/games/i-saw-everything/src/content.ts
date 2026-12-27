/** Reads the names of everything that can march. Each id has a drawing of its own. */
import { cleanText, LANGUAGES, type Language } from '@couch-chaos/core';

export const KINDS = ['figures', 'hats', 'objects'] as const;
export type Kind = (typeof KINDS)[number];

export type Item = { id: string } & Record<Language, string>;
export type Content = Record<Kind, Item[]>;

/** Always in the parade somewhere. */
export const GOOSE = 'goose';
/** A parade needs this many of each kind, all different. */
export const WALKERS = 6;
const MAX_NAME = 30;

/** Throws an Error that says what to fix. */
export function parseContent(json: string): Content {
  const data = JSON.parse(json.replace(/^\uFEFF/, '')) as Record<string, unknown> | null;
  const content = {} as Content;
  for (const kind of KINDS) {
    const list = data?.[kind];
    if (!Array.isArray(list) || list.length < WALKERS) {
      throw new Error(`The file needs at least ${WALKERS} ${kind}.`);
    }
    const ids = new Set<string>();
    content[kind] = list.map((entry: unknown, i) => {
      const item = {} as Item;
      for (const field of ['id', ...LANGUAGES] as const) {
        const value = (entry as Partial<Item> | null)?.[field];
        const text = typeof value === 'string' && cleanText(value, MAX_NAME);
        if (!text) throw new Error(`Entry ${i + 1} of the ${kind}: a text is missing.`);
        item[field] = text;
      }
      if (ids.has(item.id)) throw new Error(`Entry ${i + 1} of the ${kind}: the id is used twice.`);
      ids.add(item.id);
      return item;
    });
  }
  if (!content.figures.some((figure) => figure.id === GOOSE)) {
    throw new Error('The goose is missing.');
  }
  return content;
}
