/** One round on the shared screen. */
import { fill } from '@couch-chaos/i18n';
import {
  cardsClass,
  Countdown,
  DoneCount,
  DoneList,
  Play,
  playerNames,
  Standings,
  Sticker,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame, TreatResult } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { treatSvg } from './art/treats.ts';

function Result({ view, result, text }: ScreenProps & { result: TreatResult; text: GameTexts }) {
  const { grabbers, forks, winner, points } = result;
  if (grabbers.length === 0) return <p class="result">{text.untouched}</p>;
  const squabble = grabbers.length > 1;
  return (
    <p class="result">
      <span>
        {winner === null ? (
          <>
            {fill(text.squashed, { names: playerNames(view, grabbers) })}
            {forks.length > 1 && ` ${text.forkClash}`}
          </>
        ) : (
          <>
            <strong>
              {fill(text.gets, { name: playerNames(view, [winner]), points: String(points) })}
            </strong>
            {squabble && ` ${text.forkWon}`}
            {result.craved && ` ${text.craved}`}
            {result.keptWord && ` ${text.keptWord}`}
          </>
        )}
      </span>
    </p>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const names = new Map(game.table.map((treat) => [treat.id, treat[view.language]]));
  const prompt = { announce: text.announceNow, talk: text.talkNow, grab: text.grabNow };
  const announced = (game.stage === 'talk' || game.stage === 'grab') && (
    <ul class="announced" data-testid="announced">
      {view.players
        .filter((player) => game.participants.includes(player.id))
        .map((player) => {
          const treat = names.get(game.announced[player.id] ?? '');
          return (
            <li key={player.id}>
              {treat === undefined
                ? fill(text.saidNothing, { name: player.name })
                : fill(text.wants, { name: player.name, treat })}
            </li>
          );
        })}
    </ul>
  );
  return (
    <Play
      wide
      label={
        <>
          {fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}
          {game.double && ` · ${text.double}`}
        </>
      }
      left={
        game.stage !== 'reveal' && (
          <>
            <Countdown clock={view.clock} paused={view.pause !== null} />
            <p class="instruction" data-testid="stage">
              {prompt[game.stage]}
            </p>
          </>
        )
      }
      right={
        game.stage === 'reveal' ? null : game.stage === 'announce' || game.stage === 'grab' ? (
          <>
            <DoneCount view={view} done={game.done.length} total={game.participants.length} />
            {game.stage === 'grab' ? announced : <DoneList view={view} done={game.done} />}
          </>
        ) : (
          announced
        )
      }
    >
      <ul class={cardsClass(game.table.length)} data-testid="table">
        {game.table.map((treat) => {
          const result = game.results?.find((candidate) => candidate.treat === treat.id);
          return (
            <li key={treat.id} class={result && result.winner !== null ? 'winner' : ''}>
              <span
                class="treat"
                aria-hidden="true"
                // Our own drawing, never anything a player typed.
                dangerouslySetInnerHTML={{ __html: treatSvg(treat.id) }}
              />
              <p class="answer">{treat[view.language]}</p>
              {result ? (
                <Sticker
                  class="corner"
                  number={result.winner === null ? 0 : `+${result.points}`}
                  word={text.pointsWord}
                />
              ) : (
                <Sticker class="corner" number={treat.value} word={text.pointsWord} />
              )}
              {result && <Result view={view} result={result} text={text} />}
            </li>
          );
        })}
      </ul>
      {game.stage === 'reveal' && (
        <div class="scores">
          <Standings view={view} />
        </div>
      )}
    </Play>
  );
}
