import { useEffect, useState } from 'preact/hooks';
import type { GameUi } from '../game-ui.ts';

const RETRY_MS = 2000;

/**
 * The screens of the game that the host runs, loaded from its package. Null until then, except
 * that with `keep` the previous game's screens stay while another's load, so that choosing a
 * game in the lobby does not blank the page.
 */
export function useGame(path: string | undefined, keep: boolean): GameUi | null {
  const [loaded, setLoaded] = useState<{ path: string; game: GameUi } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!path) return;
    let current = true;
    let retry: number | undefined;
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = `${path}ui.css`;
    document.head.append(style);
    // A browser remembers a module that failed to load, so a retry asks under another address.
    const source = `${path}ui.js${attempt ? `?retry=${attempt}` : ''}`;
    import(/* @vite-ignore */ new URL(source, location.href).href)
      .then((module: { default: GameUi }) => {
        if (current) setLoaded({ path, game: module.default });
      })
      .catch(() => {
        if (current) retry = window.setTimeout(() => setAttempt(attempt + 1), RETRY_MS);
      });
    return () => {
      current = false;
      window.clearTimeout(retry);
      style.remove();
    };
  }, [path, attempt]);

  return loaded && (keep || loaded.path === path) ? loaded.game : null;
}
