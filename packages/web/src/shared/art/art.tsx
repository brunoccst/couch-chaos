/** The drawings as page elements. They are decoration, so screen readers skip them. */
import { useId } from 'preact/hooks';
import { cushionSvg, type Mood } from './cushion.ts';

export function Art({ svg, class: name, mood }: { svg: string; class: string; mood?: Mood }) {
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
  return <Art class={`cushion ${name}`} mood={mood} svg={cushionSvg(seat, mood, id)} />;
}
