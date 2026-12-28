/**
 * Keeps the host device's own screen and the remote on a phone in step about sound and
 * animations. The screen tells the host how it is set, and takes over what a phone changes.
 */
import type { ClientMessage, ScreenSettings, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useRef } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import type { Motion } from '../motion/motion.tsx';
import type { Sound } from './sound.tsx';

export function useHostScreen(
  view: ScreenView | null,
  sound: Sound,
  motion: Motion,
  send: (message: ClientMessage) => void,
): { sound: Sound; motion: Motion } {
  /** The host's `rev` that this page has taken over. */
  const taken = useRef<number | null>(null);
  const state = view?.screenSettings;

  const tell = (settings: Partial<ScreenSettings>) => {
    // Another screen keeps its own settings to itself.
    if (state) send({ type: 'set-screen', id: newCommandId(), settings });
  };

  useEffect(() => {
    if (!state) return;
    if (!state.values) {
      tell({ ...sound.volumes, calm: motion.calm });
    } else if (taken.current !== state.rev) {
      const { calm, ...volumes } = state.values;
      sound.change(volumes);
      if (calm !== motion.calm) motion.setCalm(calm);
      taken.current = state.rev;
    }
  }, [state?.rev, state?.values === null]);

  return {
    sound: {
      ...sound,
      change(next) {
        sound.change(next);
        tell(next);
      },
    },
    motion: {
      ...motion,
      setCalm(calm) {
        motion.setCalm(calm);
        tell({ calm });
      },
    },
  };
}
