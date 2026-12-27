/** Control characters and invisible marks that reorder or hide text. Spaces are kept. */
const UNWANTED = /(?!\s)\p{Cc}|[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu;

/**
 * Returns player-typed text as it will be shown, or null if nothing usable is left.
 * The limit counts code points, so no character is cut in half.
 */
export function cleanText(input: string, maxLength: number): string | null {
  const text = input.normalize('NFC').replace(UNWANTED, '').replace(/\s+/g, ' ').trim();
  const shortened = Array.from(text).slice(0, maxLength).join('').trim();
  return shortened === '' ? null : shortened;
}
