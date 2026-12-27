/** Counted in characters as people see most of them, not in UTF-16 units. */
export const MAX_NAME_LENGTH = 16;

/** Control characters and invisible marks that reorder or hide text. Spaces are kept. */
const UNWANTED = /(?!\s)\p{Cc}|[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu;

/** Returns the name as it will be shown, or null if nothing usable is left. */
export function cleanName(input: string): string | null {
  const name = input.normalize('NFC').replace(UNWANTED, '').replace(/\s+/g, ' ').trim();
  const shortened = Array.from(name).slice(0, MAX_NAME_LENGTH).join('').trim();
  return shortened === '' ? null : shortened;
}

export function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** The first of "Name 2", "Name 3", ... that nobody has, within the length limit. */
export function freeVariation(name: string, taken: readonly string[]): string {
  for (let number = 2; ; number += 1) {
    const suffix = ` ${number}`;
    const base = Array.from(name)
      .slice(0, MAX_NAME_LENGTH - suffix.length)
      .join('')
      .trim();
    const candidate = base + suffix;
    if (!taken.some((other) => sameName(other, candidate))) return candidate;
  }
}
