/** The drawings as page elements. They are decoration, so screen readers skip them. */
import { useEffect, useId, useRef } from 'preact/hooks';
import { castSvg, type Expression } from './cast.ts';

export function Art({ svg, class: name, mood }: { svg: string; class: string; mood?: Expression }) {
  // Our own drawings from this folder, never anything a player typed.
  return (
    <span
      class={name}
      data-mood={mood}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** Large enough for a TV, and the shape every backdrop is drawn in. */
const BACKDROP = { width: 1920, height: 1200 };

/**
 * The scenery behind a page, turned into one flat picture by the processor. A tablet's graphics
 * chip then only shows it, instead of drawing every shape again whenever the page changes.
 */
export function Backdrop({ svg }: { svg: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const image = new Image();
    let current = true;
    image.onload = () => {
      const context = canvas.current?.getContext('2d', { willReadFrequently: true });
      if (current) context?.drawImage(image, 0, 0, BACKDROP.width, BACKDROP.height);
    };
    const sized = svg.replace(
      '<svg ',
      `<svg width="${BACKDROP.width}" height="${BACKDROP.height}" `,
    );
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
    return () => {
      current = false;
    };
  }, [svg]);
  return <canvas ref={canvas} class="backdrop" aria-hidden="true" {...BACKDROP} />;
}

export function Cushion({
  seat,
  mood = 'idle',
  class: name = '',
  bot = false,
}: {
  seat: number;
  mood?: Expression;
  class?: string;
  bot?: boolean | undefined;
}) {
  const id = `cushion${useId()}`;
  const svg = castSvg(seat, mood, id, 'close', bot);
  return <Art class={`cushion ${name}`} mood={mood} svg={svg} />;
}
