import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nearlySame } from '@couch-chaos/core';
import { describe, expect, it } from 'vitest';
import { GAMES } from './build-packages/games.ts';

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

/** No two ideas in a list may pass for the same answer. */
const expectIdeas = (ideas: string[], count: number, limit: number, where: string) => {
  expect(ideas, where).toHaveLength(count);
  ideas.forEach((idea, i) => {
    expect(idea.length, idea).toBeGreaterThan(0);
    expect(idea.length, idea).toBeLessThanOrEqual(limit);
    const twin = ideas.slice(i + 1).find((other) => nearlySame(idea, other));
    expect(twin, `${where}: ${idea}`).toBeUndefined();
  });
};

describe('answer ideas', () => {
  /** Games where the answer is spoken: their ideas are lines to read out. */
  const SPOKEN = [
    'couch-court',
    'i-saw-everything',
    'hands-off-the-cake',
    // Things are picked, and what is said is said out loud.
    'it-was-straight-a-minute-ago',
  ];

  it('come with every game', () => {
    for (const [id, game] of Object.entries(GAMES)) {
      // Court has both: objects to type and lines to say.
      if (SPOKEN.includes(id) && id !== 'couch-court') continue;
      // Its answers are drawings, so its ideas are shapes in the code, not words.
      if (id === 'have-you-seen-this-monster') continue;
      // Nothing is written, drawn or said: a finger is held down.
      if (id === 'the-dragon-is-only-napping') continue;
      expect(readFileSync(join(import.meta.dirname, '..', game.content), 'utf8'), id).toContain(
        '"ideas"',
      );
    }
  });

  it('are 12 for each Bad Answers Only prompt, and 40 that fit any, in every language', () => {
    const prompts = read<{ id: string; ideas: Record<Language, string[]> }[]>('prompts.json');
    const general = read<Record<Language, string[]>>('bad-answers/general-ideas.json');
    for (const language of LANGUAGES) {
      expectIdeas(general[language], 40, 100, `general ${language}`);
      for (const { id, ideas } of prompts) {
        expectIdeas(ideas[language], 12, 100, `${id} ${language}`);
        // A short list of the host's own is topped up, so these may meet.
        expectIdeas([...ideas[language], ...general[language]], 52, 100, `${id} ${language}`);
      }
    }
    // It compares some 180,000 pairs, which takes a slow runner more than the usual 5 seconds.
  }, 30_000);
});

/** A made-up answer must not pass for the true one, in any language, or for another lie. */
const expectLies = (ideas: string[], truths: string[], decoys: string[], where: string) => {
  for (const idea of ideas) {
    const taken = [...truths, ...decoys].find((other) => nearlySame(idea, other));
    expect(taken, `${where}: ${idea}`).toBeUndefined();
  }
};

describe('the drawing prompts', () => {
  const prompts = read<
    ({ id: string } & Record<Language, { prompt: string; decoys: string[]; ideas: string[] }>)[]
  >('thats-not-a-horse/prompts.json');

  it('has 12 made-up titles to suggest for each, never the real one', () => {
    for (const prompt of prompts) {
      const truths = LANGUAGES.map((language) => prompt[language].prompt);
      for (const language of LANGUAGES) {
        const { ideas, decoys } = prompt[language];
        expectIdeas(ideas, 12, 55, `${prompt.id} ${language}`);
        expectLies(ideas, truths, decoys, `${prompt.id} ${language}`);
      }
    }
  }, 30_000);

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
      { text: string; truth: string; decoys: string[]; ideas: string[] }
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

  it('has 12 lies to suggest for each, never the truth', () => {
    for (const fact of facts) {
      const truths = LANGUAGES.map((language) => fact[language].truth);
      for (const language of LANGUAGES) {
        const { ideas, decoys } = fact[language];
        expectIdeas(ideas, 12, 40, `${fact.id} ${language}`);
        expectLies(ideas, truths, decoys, `${fact.id} ${language}`);
      }
    }
  }, 30_000);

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

describe('the personal questions', () => {
  const questions = read<
    ({ id: string } & Record<Language, { decoys: string[]; ideas: string[] }>)[]
  >('that-wasnt-me/questions.json');

  it('has 12 answers to suggest for each, none like the made-up ones', () => {
    for (const question of questions) {
      for (const language of LANGUAGES) {
        const { ideas, decoys } = question[language];
        expectIdeas(ideas, 12, 60, `${question.id} ${language}`);
        expectLies(ideas, [], decoys, `${question.id} ${language}`);
      }
    }
  }, 30_000);
});

describe('the stories', () => {
  const { openings, words } = read<{
    openings: ({ id: string } & Record<Language, { chapters: string[]; ideas: string[][] }>)[];
    words: Record<Language, string>[];
  }>('nobody-leaves-the-attic/stories.json');

  it('has 12 lines to suggest for every chapter, with room for the ghosts’ word', () => {
    // The sentence around the word is at most 24 characters long.
    const longest = Math.max(...words.flatMap((word) => Object.values(word).map((w) => w.length)));
    expect(70 + 1 + 24 + longest).toBeLessThanOrEqual(120);
    for (const opening of openings) {
      for (const language of LANGUAGES) {
        const { chapters, ideas } = opening[language];
        expect(ideas, opening.id).toHaveLength(chapters.length);
        for (const [i, lines] of ideas.entries()) {
          expectIdeas(lines, 12, 70, `${opening.id} ${i} ${language}`);
        }
      }
    }
  }, 30_000);
});

describe('the court’s cupboard', () => {
  const { objects, ideas } = read<{
    objects: Record<Language, string>[];
    ideas: Record<Language, string>[];
  }>('couch-court/cases.json');

  it('has 60 more objects to suggest, none of them a spare', () => {
    for (const language of LANGUAGES) {
      const all = [...objects, ...ideas].map((object) => object[language]);
      expect(ideas).toHaveLength(60);
      expectIdeas(all, objects.length + 60, 30, language);
    }
  });
});

describe('lines to say out loud', () => {
  it.each([
    'couch-court',
    'i-saw-everything',
    'hands-off-the-cake',
    'it-was-straight-a-minute-ago',
  ])(
    'are 40 in every language for %s',
    (game) => {
      const lines = read<Record<Language, string[]>>(`${game}/lines.json`);
      for (const language of LANGUAGES) {
        expectIdeas(lines[language], 40, 45, `${game} ${language}`);
      }
    },
    30_000,
  );
});
