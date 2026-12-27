/** localStorage can be blocked, for example in some private windows. The game still works then. */
export function load(key: string): string | null {
  try {
    return localStorage.getItem(`couch-chaos.${key}`);
  } catch {
    return null;
  }
}

export function save(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(`couch-chaos.${key}`);
    else localStorage.setItem(`couch-chaos.${key}`, value);
  } catch {
    // Kept in memory only.
  }
}
