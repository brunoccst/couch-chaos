/**
 * Fills the room it is given: the text size grows or shrinks until what is inside is as large
 * as it can be without scrolling. Everything inside is sized in em, so it all follows.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

const SMALLEST = 8;
/** The largest text, as a share of the room, so that one line alone does not become a poster. */
const LARGEST = { width: 0.034, height: 0.075 };
/**
 * Text that must not break inside a word to fit, and with `whole` anything else that must not be
 * wider than its place.
 */
const WHOLE_WORDS = '.prompt, .answer, .name, .instruction, .tally, .whole';

export function Fit({ children }: { children: ComponentChildren }) {
  const room = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outer = room.current!;
    const inner = content.current!;
    const fits = (size: number) => {
      outer.style.fontSize = `${size}px`;
      // The layout height, which characters that are jumping around do not change.
      if (inner.offsetHeight > outer.clientHeight) return false;
      return [...inner.querySelectorAll<HTMLElement>(WHOLE_WORDS)].every(
        (text) => text.scrollWidth <= text.clientWidth + 1,
      );
    };
    const fit = () => {
      let low = SMALLEST;
      let high = Math.max(
        SMALLEST,
        Math.floor(
          Math.min(outer.clientWidth * LARGEST.width, outer.clientHeight * LARGEST.height),
        ),
      );
      // A word too long for any size may break after all.
      outer.classList.remove('break-words');
      if (!fits(low)) outer.classList.add('break-words');
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (fits(middle)) low = middle;
        else high = middle - 1;
      }
      outer.style.fontSize = `${low}px`;
    };
    fit();
    // What a game draws changes without this component rendering again.
    const changes = new MutationObserver(fit);
    changes.observe(inner, { childList: true, subtree: true });
    const resize = new ResizeObserver(fit);
    resize.observe(outer);
    // A game's stylesheet and fonts may arrive after its first screen.
    document.addEventListener('load', fit, true);
    void document.fonts.ready.then(fit);
    return () => {
      changes.disconnect();
      resize.disconnect();
      document.removeEventListener('load', fit, true);
    };
  }, []);

  return (
    <div class="fit" ref={room}>
      <div class="fit-content" ref={content}>
        {children}
      </div>
    </div>
  );
}
