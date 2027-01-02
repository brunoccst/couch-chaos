/** The pad a phone draws on. The phone keeps its own copy and sends the host what is new. */
import {
  encodePoint,
  MAX_DRAWING_LENGTH,
  MAX_PART_LENGTH,
  SIZE,
  THICK,
  THIN,
  type Tip,
} from '@couch-chaos/core';
import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { load, save } from '../storage.ts';
import { paint, PIXELS } from './canvas.tsx';

const SEND_EVERY_MS = 500;
/** Points closer together than this add nothing to see. */
const MIN_STEP = 14;

export interface PadLabels {
  pad: string;
  thin: string;
  thick: string;
  done: string;
}

interface Props {
  /** Names this drawing, so that a saved copy of another one is not picked up. */
  sheet: string;
  /** The drawing as far as the host has it. */
  drawing: string;
  /** Changes with every message from the host. */
  heard: unknown;
  text: PadLabels;
  online: boolean;
  paused: boolean;
  part(from: number, text: string): void;
  done(): void;
  /** Shown under the pad. `add` draws ready-made lines onto it. */
  extra?(add: (lines: string) => void): ComponentChildren;
}

export function Pad(props: Props) {
  const { sheet, heard, text, online, paused, part, done, extra } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [tip, setTip] = useState<Tip>(THIN);
  const drawing = useRef<string | null>(null);
  if (drawing.current === null) {
    // This phone's copy, or the host's if this phone has lost it.
    const [kept, saved = ''] = (load('drawing') ?? '').split('\n');
    const own = kept === sheet ? saved : '';
    drawing.current = own.length > props.drawing.length ? own : props.drawing;
  }
  /** How much the host has been sent. */
  const sent = useRef(props.drawing.length);
  const pen = useRef<{ id: number; x: number; y: number } | null>(null);
  const frame = useRef(0);
  const latest = useRef({ online, paused, part });
  latest.current = { online, paused, part };

  const flush = () => {
    const all = drawing.current!;
    save('drawing', `${sheet}\n${all}`);
    if (!latest.current.online) return;
    while (sent.current < all.length) {
      const next = all.slice(sent.current, sent.current + MAX_PART_LENGTH);
      latest.current.part(sent.current, next);
      sent.current += next.length;
    }
  };

  // Whenever the host speaks, carry on from what it has. It does so after a reconnect.
  useEffect(() => {
    sent.current = props.drawing.length;
  }, [heard]);
  useEffect(() => {
    const timer = window.setInterval(flush, SEND_EVERY_MS);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    paint(canvas.current!, drawing.current!);
    // The pad needs the room that the cushion and name take.
    document.documentElement.dataset.drawing = '';
    return () => {
      delete document.documentElement.dataset.drawing;
      window.cancelAnimationFrame(frame.current);
    };
  }, []);

  const add = (more: string) => {
    if (drawing.current!.length + more.length > MAX_DRAWING_LENGTH) return;
    drawing.current += more;
    window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => paint(canvas.current!, drawing.current!));
  };

  const point = (event: PointerEvent) => {
    const box = canvas.current!.getBoundingClientRect();
    const within = (value: number) => Math.min(SIZE, Math.max(0, value));
    return {
      x: within(((event.clientX - box.left) / box.width) * SIZE),
      y: within(((event.clientY - box.top) / box.height) * SIZE),
    };
  };

  const lift = (event: PointerEvent) => {
    if (pen.current?.id !== event.pointerId) return;
    pen.current = null;
    flush();
  };

  return (
    <div class="pad">
      <canvas
        ref={canvas}
        width={PIXELS}
        height={PIXELS}
        role="img"
        aria-label={text.pad}
        onPointerDown={(event) => {
          // One finger draws; a resting hand is ignored.
          if (pen.current || latest.current.paused) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          const { x, y } = point(event);
          pen.current = { id: event.pointerId, x, y };
          add(tip + encodePoint(x, y));
        }}
        onPointerMove={(event) => {
          const last = pen.current;
          if (last?.id !== event.pointerId) return;
          const { x, y } = point(event);
          if (Math.hypot(x - last.x, y - last.y) < MIN_STEP) return;
          pen.current = { id: last.id, x, y };
          add(encodePoint(x, y));
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        // Keeps a long press from opening the browser's menu.
        onContextMenu={(event) => event.preventDefault()}
      />
      <p class="controls">
        {[THIN, THICK].map((each) => (
          <button
            key={each}
            type="button"
            aria-pressed={tip === each}
            onClick={() => setTip(each as Tip)}
          >
            {each === THIN ? text.thin : text.thick}
          </button>
        ))}
        <button
          type="button"
          disabled={!online || paused}
          onClick={() => {
            flush();
            done();
          }}
        >
          {text.done}
        </button>
      </p>
      {extra?.((lines) => {
        add(lines);
        flush();
      })}
    </div>
  );
}
