import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePrompts, STARTER_PROMPTS } from '@couch-chaos/bad-answers';
import { definition } from '@couch-chaos/bad-answers/definition';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadPrompts, PROMPTS_FILE } from './prompts.ts';

let folder: string;
beforeEach(() => (folder = mkdtempSync(join(tmpdir(), 'couch-chaos-'))));
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const file = () => join(folder, PROMPTS_FILE);
const builtIn = JSON.stringify(STARTER_PROMPTS);

describe('the editable prompt file', () => {
  it('is written on the first start', () => {
    expect(loadPrompts(folder, builtIn)).toEqual({});
    expect(readFileSync(file(), 'utf8')).toBe(builtIn);
  });

  it('follows an update while untouched', () => {
    loadPrompts(folder, builtIn);
    expect(loadPrompts(folder, '[{ "en": "new" }]')).toEqual({});
    expect(readFileSync(file(), 'utf8')).toBe('[{ "en": "new" }]');
  });

  it('keeps the host’s changes, also after an update', () => {
    loadPrompts(folder, builtIn);
    writeFileSync(file(), '\uFEFF[{ "de": "Nur deutsch" }]');
    const { json } = loadPrompts(folder, '[{ "en": "new" }]');
    expect(parsePrompts(json!)).toEqual([
      { id: 'prompt-1', en: 'Nur deutsch', de: 'Nur deutsch', 'pt-BR': 'Nur deutsch' },
    ]);
  });

  it.each(['[', '[]', '{}', '[{ "en": "" }]'])('is refused and left alone for %s', (content) => {
    writeFileSync(file(), content);
    const game = definition.create(builtIn);
    const result = game.useContent(loadPrompts(folder, builtIn).json!);
    expect(result).toHaveProperty('error');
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
