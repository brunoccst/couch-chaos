/** The lost-property office on the shared screen. */
import { fill } from '@couch-chaos/i18n';
import {
  Art,
  Countdown,
  DoneCount,
  DoneList,
  Play,
  playerNames,
  Sticker,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import { drawingsOf, FOUND_POINTS, sew, type Case, type ScreenGame } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';

function Gallery({ cases, text }: { cases: Case[]; text: GameTexts }) {
  return (
    <ul class="gallery" data-testid="cases">
      {cases.map((one, i) => (
        <li key={i} data-found={one.found ? 'yes' : 'no'}>
          <span class="pair">
            <Art class="monster" svg={sew(one.drawings, one.parts)} />
            <Art class="monster" svg={sew(drawingsOf(one.monster), one.parts)} />
          </span>
          <p>
            <span aria-hidden="true">{one.found ? '✓' : '✗'}</span> {one.name}
          </p>
          <span class="sr">{one.found ? text.found : text.notFound}</span>
        </li>
      ))}
    </ul>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const label = fill(text.monsterOf, {
    number: String(game.turn),
    total: String(game.total),
  });
  const finder = game.finder === null ? '' : playerNames(view, [game.finder]);

  if (game.stage === 'together') {
    const count = game.cases.filter((one) => one.found).length;
    return (
      <Play
        label={text.ending}
        heading={
          <h2 class="prompt" data-testid="together">
            {fill(text.together, { found: String(count), total: String(game.cases.length) })}
          </h2>
        }
        wide
      >
        <p class="legend">{text.legend}</p>
        <Gallery cases={game.cases} text={text} />
      </Play>
    );
  }

  const poster = (
    <h2 class="prompt" data-testid="prompt">
      {fill(game.suspects.length > 0 ? text.which : text.missing, { name: game.name })}
    </h2>
  );

  if (game.stage === 'ready' || game.stage === 'look') {
    return (
      <Play
        label={label}
        heading={poster}
        left={
          <>
            {clock}
            <p class="instruction">
              {game.stage === 'ready' ? fill(text.searching, { name: finder }) : text.studying}
            </p>
          </>
        }
      >
        <div class="tag empty">
          <span aria-hidden="true">?</span>
        </div>
      </Play>
    );
  }

  if (game.stage === 'draw') {
    const drawing = view.players.filter((player) => game.artists.includes(player.id));
    return (
      <Play
        label={label}
        heading={poster}
        left={
          <>
            {clock}
            <p class="instruction">{text.drawNow}</p>
          </>
        }
        right={
          <>
            <DoneCount view={view} done={game.done.length} total={game.artists.length} />
            <DoneList view={view} done={game.done} />
          </>
        }
      >
        <div class="tag">
          <p class="label">{text.whoDraws}</p>
          <ul class="jobs" data-testid="jobs">
            {drawing.map((player) => (
              <li key={player.id}>
                <span class="name">{player.name}</span>
                <span>
                  {(game.jobs[player.id] ?? []).map((part) => text.parts[part]).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Play>
    );
  }

  const { result } = game;
  const sketch = (
    <figure class="sewn tag">
      <Art class="monster" svg={sew(game.drawings, game.parts)} />
      <figcaption>{text.sewn}</figcaption>
    </figure>
  );
  return (
    <Play
      label={label}
      heading={poster}
      wide
      left={
        result ? (
          <>
            <p class="verdict" data-testid="verdict" data-found={result.found ? 'yes' : 'no'}>
              {result.found ? text.found : result.pick === null ? text.nobodyPicked : text.notFound}
            </p>
            {result.found ? (
              <>
                <Sticker class="side" number={`+${FOUND_POINTS}`} word={text.pointsWord} />
                <p class="instruction">
                  {fill(text.everyoneGets, { points: String(FOUND_POINTS) })}
                </p>
              </>
            ) : (
              <p class="instruction">{fill(text.realOne, { number: String(result.truth + 1) })}</p>
            )}
          </>
        ) : (
          <>
            {clock}
            <p class="instruction">{fill(text.findNow, { name: finder })}</p>
          </>
        )
      }
    >
      <div class="hunt whole">
        {sketch}
        <ol class="suspects" data-testid="suspects">
          {game.suspects.map((suspect, i) => (
            <li
              key={i}
              data-truth={result?.truth === i ? 'yes' : undefined}
              data-picked={result?.pick === i ? 'yes' : undefined}
            >
              <span class="number">{i + 1}</span>
              <Art class="monster" svg={sew(drawingsOf(suspect), game.parts)} />
            </li>
          ))}
        </ol>
      </div>
    </Play>
  );
}
