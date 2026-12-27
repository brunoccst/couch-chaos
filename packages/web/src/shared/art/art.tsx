/** The drawings as page elements. They are decoration, so screen readers skip them. */
import { useId } from 'preact/hooks';
import { cushionSvg, type Mood } from './cushion.ts';

export function Art({ svg, class: name }: { svg: string; class: string }) {
  // Our own drawings from this folder, never anything a player typed.
  return <span class={name} aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export function Cushion({
  seat,
  mood = 'idle',
  class: name = '',
}: {
  seat: number;
  mood?: Mood;
  class?: string;
}) {
  const id = `cushion${useId()}`;
  return <Art class={`cushion ${name}`} svg={cushionSvg(seat, mood, id)} />;
}
