import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';

/** The element a game draws itself into. It takes no room of its own in the layout. */
export function GameSlot({ draw }: { draw(element: Element, empty: boolean): void }) {
  const element = useRef<HTMLDivElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  useLayoutEffect(() => draw(element.current!, false));
  useEffect(() => {
    const target = element.current!;
    return () => latest.current(target, true);
  }, []);
  return <div class="game-slot" ref={element} />;
}
