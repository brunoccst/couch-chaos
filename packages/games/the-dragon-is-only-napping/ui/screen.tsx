/** The cave on the shared screen: the dragon, and under it who is holding and what they have. */
import { fill } from '@couch-chaos/i18n';
import { Art, Cushion, Play, playerNames, Sticker, type ScreenProps } from '@couch-chaos/web/kit';
import { LOOKS, type ScreenGame, type Thief } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { dragon, sack, type Mood } from './art.ts';

function Thieves({
  thieves,
  view,
  text,
}: {
  thieves: Thief[];
  view: ScreenProps['view'];
  text: GameTexts;
}) {
  return (
    <ul class="thieves" data-testid="thieves">
      {thieves.map((thief) => {
        const player = view.players.find((each) => each.id === thief.id);
        if (!player) return null;
        const holding = thief.heldMs !== null;
        const caught = (thief.dropped ?? 0) > 0;
        const state = caught ? 'caught' : holding ? 'holding' : thief.sack > 0 ? 'safe' : 'waiting';
        return (
          <li key={thief.id} data-state={state}>
            <span class="who">
              <Cushion
                seat={player.seat}
                bot={player.bot}
                mood={caught ? 'shocked' : state === 'safe' ? 'done' : 'idle'}
                class="small-cushion"
              />
              {holding && (
                // The sack swells from where the finger has already got to.
                <span class="swag" style={{ animationDelay: `-${thief.heldMs}ms` }}>
                  <Art class="sack" svg={sack()} />
                </span>
              )}
            </span>
            <span class="name">{player.name}</span>
            <strong>
              {holding && <span class="sr">{text.holding} </span>}
              {caught ? `−${thief.dropped}` : thief.sack > 0 ? thief.sack : holding ? '…' : ''}
            </strong>
            {caught && <small>{text.droppedWord}</small>}
            {state === 'safe' && <small>{text.safeWord}</small>}
          </li>
        );
      })}
    </ul>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const name = game.dragon === null ? '' : playerNames(view, [game.dragon]);
  const label = fill(text.dragonOf, {
    turn: String(game.turn),
    total: String(game.total),
    look: String(game.look),
    looks: String(LOOKS),
  });

  const title = {
    ready: fill(text.isDragon, { name, cave: game.cave }),
    grab: text.grabTitle,
    wake: text.eyeOpen,
    caught: game.won ? fill(text.dragonGot, { gold: String(game.won) }) : text.dragonNothing,
  }[game.stage];
  const instruction = {
    ready: text.thievesReady,
    grab: text.grabNow,
    wake: text.letGo,
    caught: '',
  }[game.stage];
  const mood: Mood =
    game.stage === 'wake' || (game.stage === 'caught' && game.won) ? 'awake' : 'asleep';

  return (
    <Play
      label={label}
      heading={
        <h2 class="prompt" data-testid="prompt">
          {title}
        </h2>
      }
      left={
        game.stage === 'caught' ? (
          <>
            <Sticker class="side" number={game.won ?? 0} word={text.goldWord} />
            <p class="instruction">{name}</p>
          </>
        ) : (
          <p class="instruction">{instruction}</p>
        )
      }
    >
      <div class="cave whole" data-stage={game.stage}>
        <div class="lair">
          {/* A fake snort plays over the sleeping dragon, once for each. */}
          <Art class={`dragon ${mood}`} svg={dragon(mood)} />
          {game.stage === 'grab' && game.snorts > 0 && (
            <div class="fake" key={game.snorts} data-testid="snort">
              <Art class="dragon" svg={dragon('snort')} />
              <p class="snort">{text.snortSound}</p>
            </div>
          )}
        </div>
        <Thieves thieves={game.thieves} view={view} text={text} />
      </div>
    </Play>
  );
}
