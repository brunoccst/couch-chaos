/** A thief's or the dragon's phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import { Art, HowToList, newCommandId, type PhoneProps } from '@couch-chaos/web/kit';
import { useEffect, useRef, useState } from 'preact/hooks';
import { goldFor, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { dragon, sack } from './art.ts';
import { howToPlay } from './how-to.ts';

/** The button a thief holds. The gold beside it is counted here, and the host has the last word. */
function Grab({
  game,
  text,
  closed,
  hold,
  release,
}: {
  game: PlayerGame;
  text: GameTexts;
  closed: boolean;
  hold(): void;
  release(): void;
}) {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const down = useRef(false);
  const letting = useRef(release);
  letting.current = release;

  const press = () => {
    if (down.current || closed) return;
    down.current = true;
    setSince(performance.now());
    setNow(performance.now());
    hold();
  };
  const lift = () => {
    if (!down.current) return;
    down.current = false;
    setSince(null);
    letting.current();
  };

  useEffect(() => {
    if (since === null) return;
    const ticking = window.setInterval(() => setNow(performance.now()), 100);
    return () => window.clearInterval(ticking);
  }, [since]);
  // A finger that the page never sees lift, such as when the phone locks, lets go.
  useEffect(() => {
    const gone = () => document.visibilityState === 'hidden' && lift();
    document.addEventListener('visibilitychange', gone);
    return () => document.removeEventListener('visibilitychange', gone);
  });

  const held = since === null ? 0 : goldFor(now - since);
  const label =
    since !== null ? text.letGoButton : game.sack > 0 ? text.holdAgain : text.holdButton;
  return (
    <>
      <p class="sackful" data-testid="sack">
        <span>{text.sack}</span> <strong>{game.sack + held}</strong>
      </p>
      <button
        type="button"
        class="grab"
        data-held={since !== null ? 'yes' : 'no'}
        data-wake={game.stage === 'wake' ? 'yes' : 'no'}
        // Not `disabled`: a disabled button would not see the finger lift.
        aria-disabled={closed}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          press();
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onLostPointerCapture={lift}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.key !== ' ' && event.key !== 'Enter') return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={(event) => {
          if (event.key === ' ' || event.key === 'Enter') lift();
        }}
      >
        <Art class="sack" svg={sack()} />
        <span>{label}</span>
      </button>
    </>
  );
}

function Lurk({
  game,
  text,
  closed,
  act,
}: {
  game: PlayerGame;
  text: GameTexts;
  closed: boolean;
  act(kind: Command['kind']): void;
}) {
  const [early, setEarly] = useState(game.lookInMs > 0);
  useEffect(() => {
    setEarly(game.lookInMs > 0);
    const timer = window.setTimeout(() => setEarly(false), game.lookInMs);
    return () => window.clearTimeout(timer);
  }, [game.lookInMs, game.look]);
  return (
    <>
      <Art class="dragon" svg={dragon('asleep')} />
      <button type="button" class="open-eye" disabled={closed || early} onClick={() => act('peek')}>
        {early ? text.notYet : text.openEye}
      </button>
      <button
        type="button"
        class="snort-button"
        disabled={closed || game.snortsLeft === 0}
        onClick={() => act('snort')}
      >
        {text.snort} · {fill(text.snortLeft, { number: String(game.snortsLeft) })}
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
  const act = (kind: Command['kind']) =>
    send({
      type: 'game',
      id: newCommandId(),
      command: { kind, turn: game.turn, look: game.look },
    });
  const closed = !online || view.pause !== null;

  switch (game.stage) {
    case 'ready':
      return (
        <p data-testid="task">
          {game.dragon ? text.youDragon : fill(text.getReady, { name: game.dragonName })}
        </p>
      );
    case 'grab':
    case 'wake':
      if (game.dragon) {
        return game.stage === 'grab' ? (
          <Lurk game={game} text={text} closed={closed} act={act} />
        ) : (
          <p data-testid="task">{text.opening}</p>
        );
      }
      return (
        <>
          <p data-testid="task" class={game.stage === 'wake' ? 'alarm' : undefined}>
            {game.stage === 'wake' ? text.eyeOpen : text.grabNow}
          </p>
          <Grab
            key={`${game.turn}-${game.look}`}
            game={game}
            text={text}
            closed={closed || game.stage === 'wake'}
            hold={() => act('hold')}
            release={() => act('release')}
          />
        </>
      );
    case 'caught': {
      const message = game.dragon
        ? game.won
          ? fill(text.youGot, { gold: String(game.won) })
          : text.youGotNothing
        : game.dropped
          ? fill(text.lost, { gold: String(game.dropped) })
          : game.sack > 0
            ? fill(text.kept, { gold: String(game.sack) })
            : text.keptNothing;
      return (
        <>
          <p data-testid="task">{message}</p>
          <p>{text.watch}</p>
        </>
      );
    }
  }
}
