/** Keeps the sound in step with the shared screen, and offers the volume controls. */
import type { Messages } from '@couch-chaos/i18n';
import type { ScreenView } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Motion } from '../motion/motion.tsx';
import type { GameSound } from '../game-ui.ts';
import {
  COUNTDOWN_SECONDS,
  effectsFor,
  levelFor,
  musicFor,
  SHARED_CUES,
  type SoundLog,
} from './cues.ts';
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

export function useSound(view: ScreenView | null, game: GameSound | null): Sound {
  const player = useRef<SoundPlayer | null>(null);
  const previous = useRef<ScreenView | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [volumes, setVolumes] = useState(savedVolumes);

  useEffect(() => {
    if (!game) return;
    let current: SoundPlayer;
    try {
      current = new SoundPlayer({ ...SHARED_CUES, ...game.cues }, game.layers, (running) =>
        setBlocked(!running),
      );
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
      player.current = null;
    };
  }, [game]);

  useEffect(() => {
    player.current?.setVolumes(volumes);
  }, [volumes, game]);

  useEffect(() => {
    const current = player.current;
    if (!view || !current || !game) return;
    const intro = view.intro;
    const offset =
      intro && view.clock
        ? intro.step * game.introStepSeconds + (view.clock.totalMs - view.clock.remainingMs) / 1000
        : (game.musicStart?.(view) ?? 0);
    current.setLevel(levelFor(view, game));
    current.setMusic(musicFor(view, game), offset);
    const effects = effectsFor(previous.current, view, game);
    for (const effect of effects) current.effect(effect);
    for (const effect of effects) {
      const echo = game.echoes[effect];
      for (const delay of echo?.delaysMs ?? []) {
        window.setTimeout(() => current.effect(echo!.cue), delay);
      }
    }
    previous.current = view;

    // The snare and the countdown depend on time passing, not on a new view.
    const timed = game.timed(view);
    if (!view.clock || view.pause || !timed) {
      current.setSnare(false);
      return;
    }
    const endsAt = performance.now() + view.clock.remainingMs;
    let last = Math.ceil(view.clock.remainingMs / 1000);
    const tick = () => {
      const left = endsAt - performance.now();
      current.setSnare(timed.layerFromMs !== null && left <= timed.layerFromMs);
      const second = Math.ceil(left / 1000);
      if (second < last && second > 0 && second <= COUNTDOWN_SECONDS) current.effect('countdown');
      last = second;
    };
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [view, game]);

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
