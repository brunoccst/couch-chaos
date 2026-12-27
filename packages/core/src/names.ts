import { cleanText } from './text.ts';

/** Counted in characters as people see most of them, not in UTF-16 units. */
export const MAX_NAME_LENGTH = 16;

/** Returns the name as it will be shown, or null if nothing usable is left. */
export function cleanName(input: string): string | null {
  return cleanText(input, MAX_NAME_LENGTH);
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
