/** The prompt files: what one looks like and how it is read. */
import { cleanText, type Language } from '@couch-chaos/core';
import generalIdeas from '../../../../content/bad-answers/general-ideas.json' with { type: 'json' };

export const MAX_ANSWER_LENGTH = 100;

export type PromptText = Record<Language, string>;
/** `ideas` are ready-made answers that suit this prompt. */
export type Prompt = { id: string; ideas?: PromptText[] } & PromptText;
export const MAX_PROMPT_LENGTH = 200;

/** Ideas that fit almost any prompt, for prompts that bring none or too few. */
export const GENERAL_IDEAS: readonly PromptText[] = readIdeas(generalIdeas)!;

/** Reads the `ideas` of a prompt: one list for each language, in the same order. */
function readIdeas(data: unknown): PromptText[] | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const lists = (['en', 'de', 'pt-BR'] as const).map((language) => {
    const list = (data as Record<string, unknown>)[language];
    return Array.isArray(list) ? (list as unknown[]) : [];
  });
  const ideas: PromptText[] = [];
  for (let i = 0; i < Math.max(...lists.map((list) => list.length)); i += 1) {
    const [en, de, ptBR] = lists.map((list) => {
      const value = list[i];
      return typeof value === 'string' ? cleanText(value, MAX_ANSWER_LENGTH) : null;
    });
    const any = en ?? de ?? ptBR;
    if (any) ideas.push({ en: en ?? any, de: de ?? any, 'pt-BR': ptBR ?? any });
  }
  return ideas.length > 0 ? ideas : undefined;
}

/**
 * Reads a prompt file that a person may have edited. Each entry needs text in at least one
 * language; the others fall back to it. Throws an Error that says what to fix.
 */
export function parsePrompts(json: string): Prompt[] {
  let data: unknown;
  try {
    // Some Windows editors put an invisible mark at the start of a file.
    data = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch (error) {
    throw new Error(`The file is not valid JSON. ${(error as Error).message}`, { cause: error });
  }
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The file must hold a list of at least one prompt.');
  }
  const ids = new Set<string>();
  return data.map((entry: unknown, i) => {
    const fields = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<
      string,
      unknown
    >;
    const text = (language: Language) => {
      const value = fields[language];
      return typeof value === 'string' ? cleanText(value, MAX_PROMPT_LENGTH) : null;
    };
    const any = text('en') ?? text('de') ?? text('pt-BR');
    if (any === null) throw new Error(`Prompt ${i + 1} has no text.`);
    let id = typeof fields.id === 'string' && fields.id !== '' ? fields.id : `prompt-${i + 1}`;
    while (ids.has(id)) id += '+';
    ids.add(id);
    const prompt: Prompt = {
      id,
      en: text('en') ?? any,
      de: text('de') ?? any,
      'pt-BR': text('pt-BR') ?? any,
    };
    const ideas = readIdeas(fields.ideas);
    if (ideas) prompt.ideas = ideas;
    return prompt;
  });
}
