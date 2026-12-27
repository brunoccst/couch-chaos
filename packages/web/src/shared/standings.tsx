import type { ScreenView } from '@couch-chaos/protocol';
import { CountUp } from '../motion/motion.tsx';
import { Cushion } from './art/art.tsx';

export function Standings({ view, ranking = false }: { view: ScreenView; ranking?: boolean }) {
  return (
    <ol class={ranking ? 'standings ranking' : 'standings'} data-testid="standings">
      {view.standings.map((standing) => (
        <li key={standing.id} value={standing.rank}>
          <Cushion
            seat={standing.seat}
            mood={standing.rank === 1 ? 'cheer' : 'idle'}
            class="tiny"
          />{' '}
          <span class="name">{standing.name}</span>{' '}
          <strong>
            <CountUp value={standing.score} />
          </strong>
        </li>
      ))}
    </ol>
  );
}
