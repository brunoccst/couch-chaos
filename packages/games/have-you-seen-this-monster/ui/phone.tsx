/** A searcher's or an artist's phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Art,
  Countdown,
  HowToList,
  IdeaPicker,
  newCommandId,
  Pad,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { useState } from 'preact/hooks';
import { drawingsOf, padSvg, sew, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** A command without the turn number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'turn'>
    : never
  : never;

function Lineup({
  game,
  text,
  closed,
  pick,
}: {
  game: PlayerGame;
  text: GameTexts;
  closed: boolean;
  pick(suspect: number): void;
}) {
  const [marked, setMarked] = useState<number | null>(null);
  return (
    <>
      <p>{text.pickYours}</p>
      <figure class="sewn tag">
        <Art class="monster" svg={sew(game.drawings, game.parts)} />
        <figcaption>{text.sewn}</figcaption>
      </figure>
      <ol class="suspects">
        {game.suspects.map((suspect, i) => (
          <li key={i}>
            <button
              type="button"
              aria-pressed={marked === i}
              aria-label={fill(text.suspect, { number: String(i + 1) })}
              onClick={() => setMarked(i)}
            >
              <span class="number">{i + 1}</span>
              <Art class="monster" svg={sew(drawingsOf(suspect), game.parts)} />
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        class="that-one"
        disabled={closed || marked === null}
        onClick={() => marked !== null && pick(marked)}
      >
        {text.thatOne}
      </button>
    </>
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
  const act = (action: Action) =>
    send({ type: 'game', id: newCommandId(), command: { ...action, turn: game.turn } });
  const paused = view.pause !== null;
  const clock = <Countdown clock={view.clock} paused={paused} />;
  const parts = game.jobs.map((part) => text.parts[part]).join(', ');

  switch (game.stage) {
    case 'ready':
      return (
        <p data-testid="task">
          {game.finder ? fill(text.youSearch, { name: game.name }) : fill(text.youLook, { parts })}
        </p>
      );
    case 'look':
      return game.monster ? (
        <>
          <p data-testid="task">{fill(text.lookNow, { parts })}</p>
          {clock}
          <figure class="sewn tag" data-testid="monster">
            <Art class="monster" svg={sew(drawingsOf(game.monster), game.parts)} />
            <figcaption>{game.name}</figcaption>
          </figure>
        </>
      ) : (
        <p data-testid="task">{text.noPeeking}</p>
      );
    case 'draw': {
      if (game.finder) return <p data-testid="task">{text.waitDraw}</p>;
      const { part } = game;
      if (!part) {
        return (
          <>
            <p data-testid="task">{text.drawn}</p>
            <p>{text.waitingForOthers}</p>
          </>
        );
      }
      const hint =
        part === 'arms' || part === 'wings' ? text.both : part === 'tail' ? text.tailHint : null;
      return (
        <>
          <h2 data-testid="task">{fill(text.drawThe, { part: text.parts[part] })}</h2>
          {clock}
          {hint && <p class="hint">{hint}</p>}
          {/* A new part gets a new, empty pad. */}
          <Pad
            key={game.sheet}
            sheet={game.sheet}
            drawing={game.drawing}
            heard={game}
            text={text}
            online={online}
            paused={paused}
            part={(from, more) => act({ kind: 'part', part, from, text: more })}
            done={() => act({ kind: 'done', part })}
            extra={(add) => (
              <IdeaPicker
                ideas={game.outlines}
                language={language}
                onSelect={add}
                show={(outline, number) => (
                  <span class="shape">
                    <Art class="outline" svg={padSvg(outline)} />
                    <span>{fill(text.shapeNumber, { number: String(number) })}</span>
                  </span>
                )}
              />
            )}
          />
        </>
      );
    }
    case 'guess':
      return game.finder ? (
        <>
          {clock}
          <Lineup
            key={game.turn}
            game={game}
            text={text}
            closed={!online || paused}
            pick={(suspect) => act({ kind: 'pick', suspect })}
          />
        </>
      ) : (
        <p data-testid="task">{fill(text.quiet, { name: game.finderName })}</p>
      );
    case 'reveal':
      return (
        <>
          <p data-testid="task">
            {game.result?.found
              ? text.found
              : game.result?.pick === null
                ? text.nobodyPicked
                : text.notFound}
          </p>
          <p>{MESSAGES[language].lookAtScreen}</p>
        </>
      );
    case 'together':
      return <p data-testid="task">{MESSAGES[language].lookAtScreen}</p>;
  }
}
