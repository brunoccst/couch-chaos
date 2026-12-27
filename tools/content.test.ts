import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const LANGUAGES = ['en', 'de', 'pt-BR'] as const;
type Language = (typeof LANGUAGES)[number];

const read = <T>(path: string) =>
  JSON.parse(readFileSync(join(import.meta.dirname, '../content', path), 'utf8')) as T;

/** Every answer a player could see side by side has to be different. */
const expectAnswers = (answers: string[], where: string) => {
  for (const answer of answers) expect(answer.trim(), where).not.toBe('');
  expect(new Set(answers.map((a) => a.toLowerCase())).size, where).toBe(answers.length);
};

const expectUnique = (values: string[]) => expect(new Set(values).size).toBe(values.length);

describe('the drawing prompts', () => {
  const prompts = read<({ id: string } & Record<Language, { prompt: string; decoys: string[] }>)[]>(
    'thats-not-a-horse/prompts.json',
  );

  it('has 120 prompts, each in every language with 4 made-up titles', () => {
    expect(prompts).toHaveLength(120);
    expectUnique(prompts.map((p) => p.id));
    for (const language of LANGUAGES) {
      expectUnique(prompts.map((p) => p[language].prompt.toLowerCase()));
      for (const prompt of prompts) {
        expect(prompt[language].decoys, prompt.id).toHaveLength(4);
        expectAnswers([prompt[language].prompt, ...prompt[language].decoys], prompt.id);
      }
    }
  });
});

describe('the facts', () => {
  const facts = read<
    ({ id: string; topic: string; source: string } & Record<
      Language,
      { text: string; truth: string; decoys: string[] }
    >)[]
  >('suspiciously-true/facts.json');
  const sources = read<
    Record<string, { checked: string; sources: { url: string; quote: string }[] }>
  >('suspiciously-true/sources.json');

  it('has 12 facts in each of 8 topics', () => {
    expectUnique(facts.map((f) => f.id));
    const topics = new Map<string, number>();
    for (const fact of facts) topics.set(fact.topic, (topics.get(fact.topic) ?? 0) + 1);
    expect([...topics.values()]).toEqual(Array(8).fill(12));
  });

  it('has one gap, the truth and 4 lies in every language', () => {
    for (const fact of facts) {
      expect(fact.source, fact.id).not.toBe('');
      for (const language of LANGUAGES) {
        expect(fact[language].text.split('____'), fact.id).toHaveLength(2);
        expect(fact[language].decoys, fact.id).toHaveLength(4);
        expectAnswers([fact[language].truth, ...fact[language].decoys], fact.id);
      }
    }
  });

  it('has two sources on different sites and a check date for every fact', () => {
    expect(Object.keys(sources).sort()).toEqual(facts.map((f) => f.id).sort());
    for (const [id, entry] of Object.entries(sources)) {
      expect(entry.checked, id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.sources, id).toHaveLength(2);
      for (const source of entry.sources) expect(source.quote, id).not.toBe('');
      expectUnique(entry.sources.map((s) => new URL(s.url).hostname));
    }
  });
});
