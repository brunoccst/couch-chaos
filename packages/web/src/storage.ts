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

/** Kept only while this page stays open, which includes a reload. */
export function loadForReload(key: string): string | null {
  try {
    return sessionStorage.getItem(`couch-chaos.${key}`);
  } catch {
    return null;
  }
}

export function saveForReload(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(`couch-chaos.${key}`);
    else sessionStorage.setItem(`couch-chaos.${key}`, value);
  } catch {
    // A reload then starts from the plain lobby.
  }
}
