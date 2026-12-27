import type { Language } from '@couch-chaos/core';
import { de } from './de.ts';
import { en, type Messages } from './en.ts';
import { ptBR } from './pt-BR.ts';

export type { Messages } from './en.ts';

export const MESSAGES: Record<Language, Messages> = { en, de, 'pt-BR': ptBR };

/** Picks a game language from a browser's preference list, English if none fits. */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const primary = tag.toLowerCase().split('-')[0];
    if (primary === 'de') return 'de';
    if (primary === 'pt') return 'pt-BR';
    if (primary === 'en') return 'en';
  }
  return 'en';
}

export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
