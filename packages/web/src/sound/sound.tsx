/** Keeps the sound in step with the shared screen, and offers the volume controls. */
import type { Messages } from '@couch-chaos/i18n';
import type { ScreenView } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Motion } from '../motion/motion.tsx';
import manifest from '../shared/audio/cues.json';
import { COUNTDOWN_SECONDS, effectsFor, musicFor, SNARE_MS, type SoundLog } from './cues.ts';
import { SoundPlayer, type Volumes } from './player.ts';

declare global {
  interface Window {
    couchSound?: SoundLog;
  }
}

const KEY = 'couch-chaos.sound';

/** The host's own screen plays. Another one stays silent, so the room hears no echo. */
const onHost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

/** Kept for this tab only, so it is back to normal after the app closes. */
function savedVolumes(): Volumes {
  const initial = { music: 0.7, effects: 0.8, muted: !onHost };
  try {
    return { ...initial, ...(JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Volumes>) };
  } catch {
    return initial;
  }
}

export interface Sound {
  volumes: Volumes;
  /** True while the browser still waits for a click before it plays anything. */
  blocked: boolean;
  change(next: Partial<Volumes>): void;
}

export function useSound(view: ScreenView | null): Sound {
  const player = useRef<SoundPlayer | null>(null);
  const previous = useRef<ScreenView | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [volumes, setVolumes] = useState(savedVolumes);

  useEffect(() => {
    let current: SoundPlayer;
    try {
      current = new SoundPlayer((running) => setBlocked(!running));
    } catch {
      return; // No audio on this device.
    }
    player.current = current;
    window.couchSound = current.log;
    setBlocked(!current.running);
    const unlock = () => current.resume();
    unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      current.close();
    };
  }, []);

  useEffect(() => {
    player.current?.setVolumes(volumes);
  }, [volumes]);

  useEffect(() => {
    const current = player.current;
    if (!view || !current) return;
    const intro = view.intro;
    const offset =
      intro && view.clock
        ? intro.step * manifest.introStepSeconds +
          (view.clock.totalMs - view.clock.remainingMs) / 1000
        : 0;
    current.setMusic(musicFor(view), offset);
    const effects = effectsFor(previous.current, view);
    for (const effect of effects) current.effect(effect);
    // Points tick while the number counts up.
    if (effects.includes('vote-land')) {
      for (const delay of [150, 300, 450, 600]) {
        window.setTimeout(() => current.effect('point-tick'), delay);
      }
    }
    previous.current = view;

    // The snare and the countdown depend on time passing, not on a new view.
    const stage = view.game?.stage;
    if (!view.clock || view.pause || (stage !== 'answer' && stage !== 'vote')) {
      current.setSnare(false);
      return;
    }
    const endsAt = performance.now() + view.clock.remainingMs;
    let last = Math.ceil(view.clock.remainingMs / 1000);
    const tick = () => {
      const left = endsAt - performance.now();
      current.setSnare(stage === 'answer' && left <= SNARE_MS);
      const second = Math.ceil(left / 1000);
      if (second < last && second > 0 && second <= COUNTDOWN_SECONDS) current.effect('countdown');
      last = second;
    };
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [view]);

  return {
    volumes,
    blocked,
    change(next) {
      const merged = { ...volumes, ...next };
      setVolumes(merged);
      try {
        sessionStorage.setItem(KEY, JSON.stringify(merged));
      } catch {
        // Kept in memory only.
      }
    },
  };
}

export function SoundControls({
  sound,
  motion,
  text,
}: {
  sound: Sound;
  motion: Motion;
  text: Messages;
}) {
  const { volumes, blocked, change } = sound;
  const slider = (key: 'music' | 'effects', label: string) => (
    <label>
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.1}
        value={volumes[key]}
        onInput={(event) => change({ [key]: Number(event.currentTarget.value) })}
      />
    </label>
  );
  return (
    <div class="sound">
      {blocked && !volumes.muted ? (
        // Any click starts the sound, this one included.
        <button type="button">{text.soundOn}</button>
      ) : (
        <button type="button" onClick={() => change({ muted: !volumes.muted })}>
          {volumes.muted ? text.soundOn : text.mute}
        </button>
      )}
      {slider('music', text.music)}
      {slider('effects', text.effects)}
      <label>
        <input
          type="checkbox"
          checked={motion.calm}
          onChange={(event) => motion.setCalm(event.currentTarget.checked)}
        />
        {text.calm}
      </label>
    </div>
  );
}
