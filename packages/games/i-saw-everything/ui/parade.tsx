/**
 * The moving parade. Each walker is drawn into a picture once, and every frame only copies
 * those pictures: drawing large vector art anew each frame has frozen the Android app before.
 */
import type { Clock } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Walker } from '../src/index.ts';
import { WALKER_BOX, walkerSvg } from './art/walkers.ts';

const SIZE = { width: 1600, height: 600 };
/** From one walker to the next. */
const SPACING = 420;
const SCALE = 1.3;
const GROUND = SIZE.height - 20;

/** A walker as a picture at the size it is shown, ready to be copied. */
async function picture(walker: Walker): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    walkerSvg(walker.figure, walker.hat, walker.object),
  )}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = WALKER_BOX.width * SCALE;
  canvas.height = WALKER_BOX.height * SCALE;
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function Parade({
  parade,
  clock,
  paused,
}: {
  parade: Walker[];
  clock: Clock | null;
  paused: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pictures, setPictures] = useState<HTMLCanvasElement[]>([]);
  const drawn = JSON.stringify(parade);

  useEffect(() => {
    let current = true;
    void Promise.all(parade.map(picture)).then((made) => current && setPictures(made));
    return () => {
      current = false;
    };
  }, [drawn]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context || !clock || pictures.length === 0) return;
    // The first walker leads. Everyone has left the other side when the time is up.
    const distance = SIZE.width + pictures.length * SPACING;
    const endsAt = performance.now() + clock.remainingMs;
    let frame = 0;
    const step = () => {
      const left = paused ? clock.remainingMs : Math.max(0, endsAt - performance.now());
      const gone = 1 - left / clock.totalMs;
      context.clearRect(0, 0, SIZE.width, SIZE.height);
      pictures.forEach((walker, i) => {
        const x = SIZE.width - gone * distance + i * SPACING;
        if (x > SIZE.width || x + walker.width < 0) return;
        const bob = Math.abs(Math.sin(x / 45)) * 18;
        context.drawImage(walker, Math.round(x), GROUND - walker.height - bob);
      });
      if (!paused && left > 0) frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [pictures, clock, paused]);

  return (
    <canvas
      ref={canvas}
      data-testid="parade"
      data-walkers={pictures.length}
      style={{ width: '100%', maxHeight: '65vh', objectFit: 'contain' }}
      {...SIZE}
    />
  );
}
