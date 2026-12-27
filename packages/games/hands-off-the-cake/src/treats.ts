import type { Language } from '@couch-chaos/core';

export interface Treat extends Record<Language, string> {
  id: string;
}

/** As many treats as the largest table needs. */
const FEWEST = 8;

export function parseTreats(json: string): Treat[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('This is not a JSON file.');
  }
  if (!Array.isArray(data) || data.length < FEWEST) {
    throw new Error(`The file needs a list of at least ${FEWEST} treats.`);
  }
  const ids = new Set<string>();
  return data.map((entry: unknown, i) => {
    const treat = (entry ?? {}) as Record<string, unknown>;
    const text = (key: string) => {
      const value = treat[key];
      if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`Treat ${i + 1} needs "${key}".`);
      }
      return value.trim();
    };
    const id = text('id');
    if (ids.has(id)) throw new Error(`Two treats have the id "${id}".`);
    ids.add(id);
    return { id, en: text('en'), de: text('de'), 'pt-BR': text('pt-BR') };
  });
}
