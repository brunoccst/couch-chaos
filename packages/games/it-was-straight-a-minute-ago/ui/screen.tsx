/** The building site on the shared screen: the tower in the middle, and how far it leans. */
import { fill } from '@couch-chaos/i18n';
import {
  Art,
  Countdown,
  Cushion,
  DoneCount,
  DoneList,
  Play,
  playerNames,
  Standings,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import { FLOORS, KINDS, lean, WEIGHTS, type Piece, type ScreenGame } from '../src/index.ts';
import { TEXTS, wishText, type GameTexts } from '../src/texts.ts';
import { furniture } from './art.ts';

/** The furthest the tower leans while it still stands, in degrees. */
const MOST_DEGREES = 6;

const weight = (pieces: readonly Piece[], side: Piece['side']) =>
  pieces.filter((piece) => piece.side === side).reduce((sum, p) => sum + WEIGHTS[p.kind], 0);

function Tower({ game }: { game: ScreenGame }) {
  const tilt = game.fallen ? 0 : (lean(game.floors) / game.limit) * MOST_DEGREES;
  // Each side has room for everyone, so a small room gets larger furniture.
  const room = Math.max(5, game.participants.length);
  const half = { width: `${room * 1.65}em` };
  // Which way it goes when it does.
  const over = lean(game.floors) < 0 ? 'left' : 'right';
  return (
    <div class="site whole" data-testid="tower" data-fallen={game.fallen ? over : 'no'}>
      <ol
        class="tower"
        style={{ fontSize: `${Math.min(1.4, 8 / room)}em`, '--tilt': `${tilt}deg` }}
      >
        {Array.from({ length: FLOORS }, (_, floor) => (
          <li key={floor} data-built={floor < game.floors.length ? 'yes' : 'no'}>
            {(['left', 'right'] as const).map((side) => (
              <span class={`half ${side}`} key={side} style={half}>
                {(game.floors[floor] ?? [])
                  .filter((piece) => piece.side === side)
                  .map((piece, i) => (
                    <Art key={i} class={`piece ${piece.kind}`} svg={furniture(piece.kind)} />
                  ))}
              </span>
            ))}
          </li>
        ))}
      </ol>
      <div class="ground" />
    </div>
  );
}

/** What each side weighs, and what everything weighs. */
function Scales({ game, text }: { game: ScreenGame; text: GameTexts }) {
  const pieces = game.floors.flat();
  return (
    <div class="gauge">
      <div class="scales" data-testid="scales">
        <span>
          {text.left} <strong>{weight(pieces, 'left')}</strong>
        </span>
        <ul class="weights" aria-label={text.weights}>
          {KINDS.map((kind) => (
            <li key={kind}>
              <Art class={`piece ${kind}`} svg={furniture(kind)} />
              <span class="sr">{text.furniture[kind].name} </span>
              <strong>{WEIGHTS[kind]}</strong>
            </li>
          ))}
        </ul>
        <span>
          {text.right} <strong>{weight(pieces, 'right')}</strong>
        </span>
      </div>
      <p class="rule">{fill(text.falls, { limit: String(game.limit) })}</p>
    </div>
  );
}

function Wishes({ view, game, text }: ScreenProps & { game: ScreenGame; text: GameTexts }) {
  return (
    <ul class={game.results!.length > 4 ? 'wishes two' : 'wishes'} data-testid="wishes">
      {game.results!.map((result) => {
        const player = view.players.find((each) => each.id === result.id);
        if (!player) return null;
        return (
          <li key={result.id} data-met={result.met ? 'yes' : 'no'}>
            <Cushion
              seat={player.seat}
              bot={player.bot}
              mood={result.points > 0 ? 'done' : 'idle'}
              class="small-cushion"
            />
            <span class="wish">
              <strong>
                {player.name} {result.met ? '✓' : '✗'}
              </strong>{' '}
              {wishText(result.wish, view.language)}
              {result.guessedBy.length > 0 && (
                <small>
                  {' '}
                  · {fill(text.guessedBy, { names: playerNames(view, result.guessedBy) })}
                </small>
              )}
            </span>
            <b class="gain">{result.points > 0 ? `+${result.points}` : '0'}</b>
          </li>
        );
      })}
    </ul>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const floor = String(game.floor);
  const title = {
    wish: fill(text.startTitle, { site: game.site }),
    pick: fill(text.pickTitle, { floor }),
    drop: game.fallen ? text.fellTitle : fill(text.dropTitle, { floor }),
    talk: text.talkTitle,
    guess: text.guessTitle,
    result: game.fallen ? text.fellTitle : text.stoodTitle,
  }[game.stage];
  const instruction = {
    wish: text.readWish,
    pick: text.pickNow,
    drop: text.watchTower,
    talk: text.talkNow,
    guess: text.guessNow,
    result: '',
  }[game.stage];
  const over = game.stage === 'result';
  const counted = game.stage === 'pick' || game.stage === 'guess';

  const label = fill(text.towerOf, {
    tower: String(game.tower),
    towers: String(game.towers),
    floor,
    floors: String(FLOORS),
  });
  const heading = (
    <h2 class="prompt" data-testid="prompt">
      {title}
    </h2>
  );

  if (over) {
    return (
      <Play label={label} heading={heading}>
        <div class="over whole">
          <Tower game={game} />
          <Wishes view={view} game={game} text={text} />
        </div>
        <div class="scores">
          <Standings view={view} />
        </div>
      </Play>
    );
  }

  return (
    <Play
      label={label}
      heading={heading}
      left={
        <>
          {(game.stage === 'pick' || game.stage === 'talk' || game.stage === 'guess') && (
            <Countdown clock={view.clock} paused={view.pause !== null} />
          )}
          <p class="instruction">{instruction}</p>
        </>
      }
      right={
        counted ? (
          <>
            <DoneCount view={view} done={game.done.length} total={game.participants.length} />
            <DoneList view={view} done={game.done} />
          </>
        ) : null
      }
    >
      <Tower game={game} />
      <Scales game={game} text={text} />
    </Play>
  );
}
