/** A builder's phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Art,
  Countdown,
  HowToList,
  newCommandId,
  SayLines,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { lean, SIDES, WEIGHTS, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS, wishText, type GameTexts } from '../src/texts.ts';
import { furniture } from './art.ts';
import { howToPlay } from './how-to.ts';

function Balance({ game, text }: { game: PlayerGame; text: GameTexts }) {
  const pieces = game.floors.flat();
  const total = (side: string) =>
    pieces.filter((p) => p.side === side).reduce((sum, p) => sum + WEIGHTS[p.kind], 0);
  return (
    <p class="balance" data-testid="balance">
      {text.left} <strong>{total('left')}</strong> · {text.right} <strong>{total('right')}</strong>
      <small> {fill(text.falls, { limit: String(game.limit) })}</small>
      <span class="sr"> {lean(game.floors)}</span>
    </p>
  );
}

export function Turn({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const closed = !online || view.pause !== null;
  const command = (body: Record<string, unknown> & { kind: Command['kind'] }) =>
    send({
      type: 'game',
      id: newCommandId(),
      command: { ...body, tower: game.tower, floor: game.floor },
    });
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const wish = game.wish && (
    <section class="secret" data-testid="wish">
      <h2>{text.yourWish}</h2>
      <p>{wishText(game.wish, language)}</p>
    </section>
  );

  switch (game.stage) {
    case 'wish':
      return wish;
    case 'pick':
      return (
        <>
          {wish}
          {clock}
          {game.placed ? (
            <p data-testid="task">
              {fill(text.placed, {
                thing: text.furniture[game.placed.kind].name,
                side: game.placed.side === 'left' ? text.leftSide : text.rightSide,
              })}
            </p>
          ) : (
            <>
              <p data-testid="task">{text.pickAsk}</p>
              <ul class="offers">
                {game.offers.map((kind, offer) => (
                  <li key={kind}>
                    <span class="thing">
                      <Art class={`piece ${kind}`} svg={furniture(kind)} />
                      <span>
                        <strong>{text.furniture[kind].name}</strong>
                        <small> {fill(text.heavy, { weight: String(WEIGHTS[kind]) })}</small>
                      </span>
                    </span>
                    {SIDES.map((side) => (
                      <button
                        key={side}
                        type="button"
                        class={side}
                        aria-label={`${text.furniture[kind].name}: ${side === 'left' ? text.left : text.right}`}
                        disabled={closed}
                        onClick={() => command({ kind: 'place', offer, side })}
                      >
                        {side === 'left' ? text.toLeft : text.toRight}
                      </button>
                    ))}
                  </li>
                ))}
              </ul>
            </>
          )}
          <Balance game={game} text={text} />
        </>
      );
    case 'drop':
      return (
        <>
          {wish}
          <p data-testid="task">{game.fallen ? text.nobody : text.watchTower}</p>
          <Balance game={game} text={text} />
        </>
      );
    case 'talk':
      return (
        <>
          {wish}
          {clock}
          <p data-testid="task">{fill(text.guessSoon, { name: game.target })}</p>
          <SayLines lines={game.lines.map((line) => line[language])} language={language} />
        </>
      );
    case 'guess':
      return (
        <>
          {wish}
          {clock}
          {game.guessed === null ? (
            <>
              <h2 data-testid="task">{fill(text.guessAsk, { name: game.target })}</h2>
              <ul class="choices">
                {game.choices.map((choice, i) => (
                  <li key={i}>
                    <button
                      type="button"
                      disabled={closed}
                      onClick={() => command({ kind: 'guess', wish: i })}
                    >
                      {wishText(choice, language)}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p data-testid="task">{text.guessedNow}</p>
          )}
        </>
      );
    case 'result':
      return (
        <>
          {wish}
          {game.fallen ? (
            <p data-testid="task">{text.nobody}</p>
          ) : (
            <>
              <p data-testid="task">{game.result?.met ? text.met : text.unmet}</p>
              {game.result?.right && <p>{text.rightGuess}</p>}
              <p>{fill(text.youGot, { points: String(game.result?.points ?? 0) })}</p>
            </>
          )}
        </>
      );
  }
}
