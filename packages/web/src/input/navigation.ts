/** Arrow keys, TV remotes and controllers move the focus around the shared screen. */
import { createReader, type Press } from './gamepad.ts';
import { nearest, type Direction } from './spatial.ts';

const CONTROLS = 'button, select, input, summary';

const KEYS: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

const openCard = () => document.querySelector<HTMLDialogElement>('dialog[open]');

/** While a card is open, only what is on it can be reached. */
const controls = (): HTMLElement[] =>
  [...(openCard() ?? document).querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (element) => !element.matches(':disabled') && element.checkVisibility(),
  );

function focus(element: HTMLElement): void {
  // Shows the outline even if the only input so far was a controller.
  document.documentElement.dataset['nav'] = 'keys';
  element.focus();
  element.scrollIntoView({ block: 'nearest' });
}

/**
 * Left and right change a list or a slider, where a controller cannot open or drag it. At the
 * end of a list they move on, so that the list does not hold the focus.
 */
function adjust(element: Element | null, direction: Direction): boolean {
  if (direction !== 'left' && direction !== 'right') return false;
  const step = direction === 'right' ? 1 : -1;
  if (element instanceof HTMLSelectElement) {
    const index = Math.min(element.options.length - 1, Math.max(0, element.selectedIndex + step));
    if (index === element.selectedIndex) return false;
    element.selectedIndex = index;
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (element instanceof HTMLInputElement && element.type === 'range') {
    if (step > 0) element.stepUp();
    else element.stepDown();
    element.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  return false;
}

function move(direction: Direction): void {
  const all = controls();
  const current = document.activeElement;
  if (!(current instanceof HTMLElement) || !all.includes(current)) {
    // Start on the game's own buttons, not on the settings.
    const first = document.querySelector<HTMLElement>('.start > .go, .controls button');
    const target = first && all.includes(first) ? first : all[0];
    if (target) focus(target);
    return;
  }
  if (adjust(current, direction)) return;
  const others = all.filter((element) => element !== current);
  const index = nearest(
    current.getBoundingClientRect(),
    others.map((element) => element.getBoundingClientRect()),
    direction,
  );
  if (index !== null) focus(others[index]!);
}

/** Presses Back on the open card. False if there is none. */
export function goBack(): boolean {
  const back = openCard()?.querySelector<HTMLButtonElement>('[data-back]');
  back?.click();
  return !!back;
}

declare global {
  interface Window {
    /** For the Android app's back button, which the page does not get by itself. */
    CouchChaosBack?(): boolean;
  }
}

function act(press: Press): void {
  const current = document.activeElement;
  if (press === 'choose') {
    if (current instanceof HTMLElement && current.matches(CONTROLS)) current.click();
    else move('down');
  } else if (press === 'back') {
    if (goBack()) return;
    const open = document.querySelector<HTMLDetailsElement>('details[open]');
    if (open) {
      open.open = false;
      focus(open.querySelector('summary')!);
    }
  } else {
    move(press);
  }
}

/** Starts listening. Returns a function that stops again. */
export function startNavigation(): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = KEYS[event.key];
    if (direction) {
      event.preventDefault();
      move(direction);
    } else if (event.key === 'Escape') {
      // Or the browser would close the card itself, unsaved changes and all.
      if (openCard()) event.preventDefault();
      act('back');
    } else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      // Enter does not tick a box by itself.
      if (event.target.type === 'checkbox') event.target.click();
    }
  };
  const onPointer = () => delete document.documentElement.dataset['nav'];

  const read = createReader();
  let frame = 0;
  const poll = (now: number) => {
    const pads = (navigator.getGamepads?.() ?? []).filter((pad): pad is Gamepad => pad !== null);
    for (const press of read(pads, now)) act(press);
    frame = requestAnimationFrame(poll);
  };
  frame = requestAnimationFrame(poll);

  window.CouchChaosBack = goBack;
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onPointer);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('pointerdown', onPointer);
  };
}
