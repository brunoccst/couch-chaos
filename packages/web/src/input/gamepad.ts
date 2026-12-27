/** Turns the state of a controller into presses, with repeats while a direction is held. */
import type { Direction } from './spatial.ts';

export type Press = Direction | 'choose' | 'back';

export interface PadState {
  buttons: readonly { pressed: boolean }[];
  axes: readonly number[];
}

/** Buttons of the browser's standard controller layout. */
const BUTTONS: [index: number, press: Press][] = [
  [0, 'choose'],
  [1, 'back'],
  [12, 'up'],
  [13, 'down'],
  [14, 'left'],
  [15, 'right'],
];
const TILT = 0.6;
const FIRST_REPEAT_MS = 450;
const REPEAT_MS = 180;

function held(pads: readonly PadState[]): Set<Press> {
  const presses = new Set<Press>();
  for (const pad of pads) {
    for (const [index, press] of BUTTONS) if (pad.buttons[index]?.pressed) presses.add(press);
    const [x = 0, y = 0] = pad.axes;
    if (x < -TILT) presses.add('left');
    if (x > TILT) presses.add('right');
    if (y < -TILT) presses.add('up');
    if (y > TILT) presses.add('down');
  }
  return presses;
}

export function createReader() {
  /** When each held press next counts again. Choose and back never repeat. */
  const due = new Map<Press, number>();
  return (pads: readonly PadState[], now: number): Press[] => {
    const current = held(pads);
    for (const press of due.keys()) if (!current.has(press)) due.delete(press);
    const out: Press[] = [];
    for (const press of current) {
      const next = due.get(press);
      if (next === undefined) {
        out.push(press);
        const once = press === 'choose' || press === 'back';
        due.set(press, once ? Infinity : now + FIRST_REPEAT_MS);
      } else if (now >= next) {
        out.push(press);
        due.set(press, now + REPEAT_MS);
      }
    }
    return out;
  };
}
