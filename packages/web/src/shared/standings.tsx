import type { ScreenView } from '@couch-chaos/protocol';
import { CountUp } from '../motion/motion.tsx';
import { Cushion } from './art/art.tsx';
import type { Expression } from './art/cast.ts';

/** First place celebrates. On the final scoreboard the others react to their place too. */
function mood(rank: number, finalists: number): Expression {
  if (rank === 1) return 'cheer';
  if (!finalists) return 'idle';
  if (rank <= 3) return 'done';
  return rank === finalists ? 'sad' : 'idle';
}

export function Standings({
  view,
  ranking = false,
  places = true,
}: {
  view: ScreenView;
  ranking?: boolean;
  /** False where everyone won or lost as one. */
  places?: boolean;
}) {
  return (
    <ol
      class={[
        'standings',
        ranking && 'ranking',
        view.standings.length > 4 && 'long',
        !places && 'placeless',
      ]
        .filter(Boolean)
        .join(' ')}
      data-testid="standings"
    >
      {view.standings.map((standing) => (
        <li key={standing.id} value={standing.rank}>
          <Cushion
            seat={standing.seat}
            bot={standing.bot}
            mood={places ? mood(standing.rank, ranking ? view.standings.length : 0) : 'cheer'}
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
