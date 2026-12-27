import type { Clock } from '@couch-chaos/protocol';
import { useLayoutEffect, useState } from 'preact/hooks';

/** Counts down from what the host last said. The host alone decides when time is up. */
export function Countdown({ clock, paused }: { clock: Clock | null; paused: boolean }) {
  const [left, setLeft] = useState(clock?.remainingMs ?? 0);

  useLayoutEffect(() => {
    if (!clock) return;
    setLeft(clock.remainingMs);
    if (paused) return;
    const endsAt = performance.now() + clock.remainingMs;
    const tick = () => setLeft(Math.max(0, endsAt - performance.now()));
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [clock, paused]);

  if (!clock) return null;
  return (
    <p class="countdown" role="timer" data-testid="countdown">
      {Math.ceil(left / 1000)}
    </p>
  );
}
