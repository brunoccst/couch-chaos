/** The attic on the shared screen. */
import { fill } from '@couch-chaos/i18n';
import {
  cardsClass,
  Countdown,
  DoneCount,
  DoneList,
  LANGUAGE_NAMES,
  Play,
  playerNames,
  Standings,
  Sticker,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const name = (id: string) => playerNames(view, [id]);
  const acting = game.stage === 'haunt' || game.stage === 'write' || game.stage === 'vote';
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;

  if (game.stage === 'story') {
    return (
      <Play label={text.theEnd} wide>
        <div lang={game.language} data-testid="story">
          <p>{game.opening}</p>
          {game.story.map((part, i) => (
            <p key={i} class="prompt">
              {part.start} {part.line}
            </p>
          ))}
        </div>
        <div class="scores">
          <Standings view={view} />
        </div>
      </Play>
    );
  }

  const last = game.story.at(-1);
  const reading = game.lines.length > 0;
  const prompt = acting && (
    <h2 class="prompt" lang={game.language} data-testid="prompt">
      {game.chapterStart}
    </h2>
  );
  const tally = (game.stage === 'write' || game.stage === 'vote') && (
    <DoneCount view={view} done={game.done.length} total={game.participants.length} />
  );
  const instruction =
    game.stage === 'haunt'
      ? text.haunting
      : game.stage === 'write'
        ? `${text.writeNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
        : text.voteNow;
  const timed = acting || game.stage === 'catch';

  return (
    <Play
      label={fill(text.chapterOf, {
        chapter: String(game.chapter),
        chapters: String(game.chapters),
      })}
      // The cards to read take the middle, so the sentence they finish moves over them.
      heading={reading && prompt}
      wide={reading}
      left={
        (timed || game.word !== null) && (
          <>
            {timed && clock}
            {acting && <p class="instruction">{instruction}</p>}
            {game.word !== null && (
              <p class="instruction" data-testid="word">
                {fill(text.mustUse, { word: game.word })}
              </p>
            )}
          </>
        )
      }
      right={
        tally && (
          <>
            {tally}
            <DoneList view={view} done={game.done} />
          </>
        )
      }
    >
      {!reading && (
        <>
          <p lang={game.language} data-testid="last-line">
            {last ? `${last.start} ${last.line}` : game.opening}
          </p>
          {prompt}
        </>
      )}
      {reading && (
        <ul class={cardsClass(game.lines.length)} data-testid="cards">
          {game.lines.map((line) => (
            <li key={line.id} class={line.id === game.winner ? 'winner' : ''}>
              <p class="answer" lang={game.language}>
                {line.text}
              </p>
              {line.result && (
                <p class="result">
                  <span>{fill(text.lineBy, { name: name(line.result.author) })}</span>
                  <Sticker
                    number={line.result.voters.length}
                    word={line.result.voters.length === 1 ? text.oneVote : text.manyVotes}
                  />
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {game.revived !== null && <h2>{fill(text.revived, { name: name(game.revived) })}</h2>}
      {game.stage === 'catch' && game.catcher !== null && (
        <h2>{fill(text.catching, { name: name(game.catcher) })}</h2>
      )}
      {game.caught !== null && (
        <h2 data-testid="caught">{fill(text.caught, { name: name(game.caught) })}</h2>
      )}
      {game.ghosts.length > 0 && (
        <p data-testid="ghosts">{fill(text.ghosts, { names: playerNames(view, game.ghosts) })}</p>
      )}
    </Play>
  );
}
