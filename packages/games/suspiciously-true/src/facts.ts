/** Reads the list of strange true facts that the game asks about. */
import { cleanText, isLanguage, LANGUAGES, type Language } from '@couch-chaos/core';

/** One limit for every answer, so that length gives nothing away. */
export const MAX_ANSWER_LENGTH = 40;
const MAX_FACT_LENGTH = 160;
/** Marks the missing words in a fact. */
export const GAP = '____';

export const TOPICS = [
  'animals',
  'history',
  'food',
  'laws',
  'space',
  'inventions',
  'places',
  'culture',
] as const;

export type Topic = (typeof TOPICS)[number];

export interface FactText {
  text: string;
  truth: string;
  /** False answers of the game's own, for when players write too few. */
  decoys: string[];
  /** Ready-made lies for players who ask for one. */
  ideas?: string[];
}

export type Fact = { id: string; topic: Topic; source: string } & Record<Language, FactText>;

/** Throws an Error that says what to fix. */
export function parseFacts(json: string): Fact[] {
  const data: unknown = JSON.parse(json.replace(/^\uFEFF/, ''));
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The file must hold a list of at least one fact.');
  }
  const ids = new Set<string>();
  return data.map((entry: unknown, i) => {
    const fail = (what: string): never => {
      throw new Error(`Fact ${i + 1}: ${what}.`);
    };
    const record = (value: unknown): Record<string, unknown> =>
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
    const line = (value: unknown, max: number): string =>
      (typeof value === 'string' && cleanText(value, max)) || fail('a text is missing');
    const fields = record(entry);
    const { id, topic } = fields;
    if (typeof id !== 'string' || id === '' || ids.has(id)) fail('the id is missing or used twice');
    if (!(TOPICS as readonly unknown[]).includes(topic)) fail('the topic is unknown');
    ids.add(id as string);
    const fact = { id, topic, source: line(fields.source, MAX_FACT_LENGTH) } as Fact;
    for (const language of LANGUAGES.filter(isLanguage)) {
      const { text, truth, decoys, ideas } = record(fields[language]);
      if (!Array.isArray(decoys)) fail('the decoys are missing');
      fact[language] = {
        text: line(text, MAX_FACT_LENGTH),
        truth: line(truth, MAX_ANSWER_LENGTH),
        decoys: (decoys as unknown[]).map((decoy) => line(decoy, MAX_ANSWER_LENGTH)),
      };
      if (!fact[language].text.includes(GAP)) fail('the text has no gap');
      if (Array.isArray(ideas)) {
        fact[language].ideas = (ideas as unknown[]).map((idea) => line(idea, MAX_ANSWER_LENGTH));
      }
    }
    return fact;
  });
}
