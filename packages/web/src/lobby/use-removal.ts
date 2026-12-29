/**
 * The removal that the header of "Choose a game" shows. The host says nothing while it removes,
 * so the screen keeps count itself: from the press until the game has left the list.
 */
import type { Library, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';

/** Removing is over in a moment. The host is asked late, so that the bar can be seen to fill. */
const ASK_AFTER_MS = 700;
const SHOW_MS = 1100;
/** A host that has not removed it by then is not going to. */
const GIVE_UP_MS = 20_000;

export interface Removal {
  /** Null while every game is being removed. */
  game: string | null;
  name: string;
}

interface Going extends Removal {
  /** Tells this removal from the ones before it, whose timers may still be running. */
  turn: number;
  /** What the app knew when it was asked. Null until it has been. */
  asked: Library | null;
  /** True until the bar has been there long enough. */
  held: boolean;
}

export function useRemoval(view: ScreenView) {
  const [going, setGoing] = useState<Going | null>(null);
  const [failed, setFailed] = useState(false);
  const turns = useRef(0);
  const library = useRef(view.library);
  library.current = view.library;

  const gone =
    !!going &&
    !view.games.some((game) => (going.game === null ? game.removable : game.id === going.game));
  const broke = !!going?.asked && view.library !== going.asked && view.library?.state === 'failed';

  useEffect(() => {
    if (!going || going.held || !(gone || broke)) return;
    setGoing(null);
    setFailed(!gone);
  }, [going, gone, broke]);

  return {
    removal: going as Removal | null,
    /** True if the last removal did not work. */
    failed,
    forget: () => setFailed(false),
    start(removal: Removal, ask: () => void) {
      const turn = ++turns.current;
      const next: Going = { ...removal, turn, asked: null, held: true };
      const change = (part: Partial<Going>) =>
        setGoing((now) => (now?.turn === turn ? { ...now, ...part } : now));
      setFailed(false);
      setGoing(next);
      // Not cleared when the card is closed: what was asked for is still to happen.
      window.setTimeout(() => {
        change({ asked: library.current });
        ask();
      }, ASK_AFTER_MS);
      window.setTimeout(() => change({ held: false }), SHOW_MS);
      window.setTimeout(() => {
        setGoing((now) => {
          if (now?.turn !== turn) return now;
          setFailed(true);
          return null;
        });
      }, GIVE_UP_MS);
    },
  };
}
