import { describe, expect, it } from 'vitest';
import { fill, MESSAGES, pickLanguage } from './index.ts';

const placeholders = (text: string) => [...text.matchAll(/\{\w+\}/g)].map((match) => match[0]);

describe('messages', () => {
  it.each(Object.entries(MESSAGES))('%s has every text and placeholder', (_, messages) => {
    for (const [key, english] of Object.entries(MESSAGES.en)) {
      const text = messages[key as keyof typeof messages];
      expect(text, key).not.toBe('');
      expect(placeholders(text), key).toEqual(placeholders(english));
    }
  });

  it('picks the first supported browser language', () => {
    expect(pickLanguage(['fr-FR', 'pt-PT', 'de'])).toBe('pt-BR');
    expect(pickLanguage(['de-AT'])).toBe('de');
    expect(pickLanguage(['ja'])).toBe('en');
  });

  it('fills placeholders', () => {
    expect(fill('Try {suggestion}.', { suggestion: 'Ana 2' })).toBe('Try Ana 2.');
  });
});
