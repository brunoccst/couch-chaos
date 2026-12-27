/** The attic on the shared screen. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  cardsClass,
  Countdown,
  Cushion,
  LANGUAGE_NAMES,
  playerNames,
  Standings,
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
      <>
        <h2>{text.theEnd}</h2>
        <div lang={game.language} data-testid="story">
          <p>{game.opening}</p>
          {game.story.map((part, i) => (
            <p key={i} class="prompt">
              {part.start} {part.line}
            </p>
          ))}
        </div>
        <Standings view={view} />
      </>
    );
  }

  const last = game.story.at(-1);
  return (
    <>
      <p>
        {fill(text.chapterOf, { chapter: String(game.chapter), chapters: String(game.chapters) })}
      </p>
      <p lang={game.language} data-testid="last-line">
        {last ? `${last.start} ${last.line}` : game.opening}
      </p>
      {acting && (
        <h2 class="prompt" lang={game.language} data-testid="prompt">
          {game.chapterStart}
        </h2>
      )}
      {game.word !== null && <p data-testid="word">{fill(text.mustUse, { word: game.word })}</p>}
      {acting && (
        <div class="status">
          {clock}
          <p>
            {game.stage === 'haunt'
              ? text.haunting
              : game.stage === 'write'
                ? `${text.writeNow} ${fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}`
                : text.voteNow}
          </p>
          {game.stage !== 'haunt' && (
            <p data-testid="done">
              {fill(MESSAGES[view.language].doneCount, {
                done: String(game.done.length),
                total: String(game.participants.length),
              })}
            </p>
          )}
          <ul class="done">
            {view.players
              .filter((player) => game.done.includes(player.id))
              .map((player) => (
                <li key={player.id}>
                  <Cushion seat={player.seat} mood="done" class="small-cushion" />
                  {player.name} ✓
                </li>
              ))}
          </ul>
        </div>
      )}
      {game.lines.length > 0 && (
        <ul class={cardsClass(game.lines.length)} data-testid="cards">
          {game.lines.map((line) => (
            <li key={line.id} class={line.id === game.winner ? 'winner' : ''}>
              <p class="answer" lang={game.language}>
                {line.text}
              </p>
              {line.result && (
                <p class="result">
                  {fill(text.lineBy, {
                    name: name(line.result.author),
                    votes: String(line.result.voters.length),
                  })}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {game.revived !== null && <h2>{fill(text.revived, { name: name(game.revived) })}</h2>}
      {game.stage === 'catch' && game.catcher !== null && (
        <>
          <h2>{fill(text.catching, { name: name(game.catcher) })}</h2>
          {clock}
        </>
      )}
      {game.caught !== null && (
        <h2 data-testid="caught">{fill(text.caught, { name: name(game.caught) })}</h2>
      )}
      {game.ghosts.length > 0 && (
        <p data-testid="ghosts">{fill(text.ghosts, { names: playerNames(view, game.ghosts) })}</p>
      )}
    </>
  );
}
