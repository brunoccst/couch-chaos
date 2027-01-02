/** Puts a drawing on a canvas, on a phone's pad and on the shared screen alike. */
import { useEffect, useRef } from 'preact/hooks';
import { decodeDrawing, SIZE, THICK } from '@couch-chaos/core';

/** Pixels inside the canvas. The page scales it to fit. */
export const PIXELS = 800;
const PAPER = '#fffdf7';
const INK = '#2a1e33';
/** Line widths as a share of the pad. */
const THIN_WIDTH = 0.008;
const THICK_WIDTH = 0.028;

export function paint(canvas: HTMLCanvasElement, drawing: string): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const scale = canvas.width / SIZE;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = INK;
  context.fillStyle = INK;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const { tip, points } of decodeDrawing(drawing)) {
    context.lineWidth = canvas.width * (tip === THICK ? THICK_WIDTH : THIN_WIDTH);
    const scaled = points.map(([x, y]) => [x * scale, y * scale] as const);
    const [x, y] = scaled[0]!;
    context.beginPath();
    if (scaled.length === 1) {
      context.arc(x, y, context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    context.moveTo(x, y);
    // Curves through the middle of each pair of points round off the corners.
    for (let i = 1; i < scaled.length - 1; i += 1) {
      const [ax, ay] = scaled[i]!;
      const [bx, by] = scaled[i + 1]!;
      context.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
    }
    const [lastX, lastY] = scaled.at(-1)!;
    context.lineTo(lastX, lastY);
    context.stroke();
  }
}

export function Picture({
  drawing,
  label,
  class: name,
}: {
  drawing: string;
  label: string;
  class: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => paint(canvas.current!, drawing), [drawing]);
  return (
    <canvas
      class={name}
      ref={canvas}
      width={PIXELS}
      height={PIXELS}
      role="img"
      aria-label={label}
      data-lines={decodeDrawing(drawing).length}
    />
  );
}
