/**
 * How much moves. Animations are CSS only, so a missed one never holds back a button or a
 * timer. `data-motion` on the page is "full", "simple" (slow device) or "calm".
 */
import { useEffect, useState } from 'preact/hooks';
import { load, save } from '../storage.ts';
import { isSlow, SAMPLE_FRAMES } from './frames.ts';

export interface Motion {
  calm: boolean;
  setCalm(calm: boolean): void;
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** `moment` changes whenever something new starts to move, which is when to measure. */
export function useMotion(moment: string): Motion {
  const [calm, setCalm] = useState(() => {
    const saved = load('calm');
    return saved === null ? reduced() : saved === 'yes';
  });
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    document.documentElement.dataset['motion'] = calm ? 'calm' : slow ? 'simple' : 'full';
  }, [calm, slow]);

  useEffect(() => {
    if (calm || slow) return;
    const times: number[] = [];
    let previous = 0;
    let frame = requestAnimationFrame(function sample(now) {
      if (previous) times.push(now - previous);
      previous = now;
      if (times.length < SAMPLE_FRAMES) frame = requestAnimationFrame(sample);
      else if (isSlow(times)) setSlow(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [moment, calm, slow]);

  return {
    calm,
    setCalm(next) {
      setCalm(next);
      save('calm', next ? 'yes' : 'no');
    },
  };
}

const COUNT_MS = 700;

/** Counts up to `value`. A timer makes sure it arrives even if no frame is ever drawn. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(() =>
    document.documentElement.dataset['motion'] === 'calm' ? value : 0,
  );
  useEffect(() => {
    if (document.documentElement.dataset['motion'] === 'calm') {
      setShown(value);
      return;
    }
    const started = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const part = Math.min(1, (now - started) / COUNT_MS);
      setShown(Math.round((value * part) / 10) * 10);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    const done = window.setTimeout(() => setShown(value), COUNT_MS + 100);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(done);
    };
  }, [value]);
  return <>{shown}</>;
}

export const CONFETTI = 40;
const PAPERS = ['#f2b134', '#c73f28', '#1f7a78', '#a9deef', '#f6b3c6', '#7db046'];

/** One shower of paper on the final scoreboard. */
export function Confetti() {
  return (
    <div class="confetti" aria-hidden="true">
      {Array.from({ length: CONFETTI }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            backgroundColor: PAPERS[i % PAPERS.length],
            animationDelay: `${(i % 10) * 0.18}s`,
            animationDuration: `${2.4 + (i % 5) * 0.35}s`,
          }}
        />
      ))}
    </div>
  );
}
