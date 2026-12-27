import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { STARTER_PROMPTS } from '@couch-chaos/host-runtime';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadPrompts, PROMPTS_FILE } from './prompts.ts';

let folder: string;
beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'couch-chaos-'))));
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const file = () => join(folder, PROMPTS_FILE);

describe('the editable prompt file', () => {
  it('is written on the first start', () => {
    expect(loadPrompts(folder).prompts).toEqual(STARTER_PROMPTS);
    expect(JSON.parse(readFileSync(file(), 'utf8'))).toEqual(STARTER_PROMPTS);
  });

  it('keeps the host’s changes, and fills in missing languages', () => {
    writeFileSync(file(), '\uFEFF[{ "de": "Nur deutsch" }]');
    expect(loadPrompts(folder).prompts).toEqual([
      { id: 'prompt-1', en: 'Nur deutsch', de: 'Nur deutsch', 'pt-BR': 'Nur deutsch' },
    ]);
  });

  it.each(['[', '[]', '{}', '[{ "en": "" }]'])('falls back and says why for %s', (content) => {
    writeFileSync(file(), content);
    const result = loadPrompts(folder);
    expect(result.prompts).toBeUndefined();
    expect(result.problem).toContain('built-in prompts');
    expect(readFileSync(file(), 'utf8')).toBe(content);
  });
});

describe('the built-in prompts', () => {
  it('are 50, each with its own id and all three languages', () => {
    expect(STARTER_PROMPTS).toHaveLength(50);
    for (const key of ['id', 'en', 'de', 'pt-BR'] as const) {
      expect(new Set(STARTER_PROMPTS.map((prompt) => prompt[key])).size, key).toBe(50);
      expect(STARTER_PROMPTS.every((prompt) => prompt[key].length <= 100)).toBe(true);
    }
  });
});
