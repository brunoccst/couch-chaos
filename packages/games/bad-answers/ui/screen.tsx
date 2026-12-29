/** One round on the shared screen. */
import { fill } from '@couch-chaos/i18n';
import type { ScreenView } from '@couch-chaos/protocol';
import {
  cardsClass,
  Countdown,
  DoneCount,
  CountUp,
  Cushion,
  DoneList,
  Play,
  Standings,
  Sticker,
  type ScreenProps,
} from '@couch-chaos/web/kit';
import type { ScreenGame } from '../src/index.ts';
import { TEXTS, voteWord } from '../src/texts.ts';

/**
 * How an author takes the result. Both gags end on a held drawing, which is all that shows
 * when movement is turned off.
 */
function Reaction(props: {
  seat: number;
  bot?: boolean | undefined;
  votes: number;
  winner: boolean;
  noVotes: string;
}) {
  if (props.winner) {
    return (
      <span class="gag gag-winner">
        <span class="burst" />
        <Cushion seat={props.seat} bot={props.bot} mood="cheer" />
      </span>
    );
  }
  if (props.votes === 0) {
    return (
      <span class="gag gag-flattened">
        <Cushion seat={props.seat} bot={props.bot} mood="dizzy" class="after" />
        <Cushion seat={props.seat} bot={props.bot} mood="flat" class="squashed" />
        <span class="slab" aria-hidden="true">
          {props.noVotes}
        </span>
      </span>
    );
  }
  return (
    <span class="gag">
      <Cushion seat={props.seat} bot={props.bot} />
    </span>
  );
}

/** "+{points}" with the number counting up. */
function Points({ template, value }: { template: string; value: number }) {
  const [before, after] = template.split('{points}');
  return (
    <>
      {before}
      <CountUp value={value} />
      {after}
    </>
  );
}

function Cards({ view, game }: { view: ScreenView; game: ScreenGame }) {
  const text = TEXTS[view.language];
  const playerOf = (id: string) => view.players.find((player) => player.id === id);
  if (game.cards.length === 0) return <p>{text.noAnswers}</p>;
  return (
    <ul class={cardsClass(game.cards.length)} data-testid="cards">
      {game.cards.map((card) => (
        <li key={card.id} class={card.result?.winner ? 'winner' : ''}>
          <p class="answer">{card.text}</p>
          {card.result && (
            <p class="result">
              {playerOf(card.result.playerId) && (
                <Reaction
                  seat={playerOf(card.result.playerId)!.seat}
                  bot={playerOf(card.result.playerId)!.bot}
                  votes={card.result.votes}
                  winner={card.result.winner}
                  noVotes={fill(text.votes, { votes: '0' })}
                />
              )}
              <span>
                <span class="name">{card.result.author}</span>
                {card.result.votes > 0 && (
                  <>
                    <br />
                    <strong>
                      <Points template={text.points} value={card.result.votes * 100} />
                    </strong>
                    {/* On its own line, so that the card keeps its height while counting up. */}
                    {card.result.winner && (
                      <>
                        <br />
                        <strong>{text.winner}</strong>
                      </>
                    )}
                  </>
                )}
              </span>
              <Sticker number={card.result.votes} word={voteWord(text, card.result.votes)} />
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Stage({ view }: ScreenProps) {
  const game = view.game as ScreenGame;
  const text = TEXTS[view.language];
  const complete = game.reveal.step >= game.reveal.totalSteps;
  const acting = game.stage === 'answer' || game.stage === 'vote';
  const prompt = (
    <h2 class="prompt" data-testid="prompt">
      {game.prompt[view.language]}
    </h2>
  );
  const cards = (game.stage === 'vote' || game.stage === 'results') && (
    <Cards view={view} game={game} />
  );
  return (
    <Play
      label={fill(text.roundOf, { round: String(game.round), rounds: String(game.rounds) })}
      heading={cards ? prompt : undefined}
      wide={Boolean(cards)}
      left={
        acting && (
          <>
            <Countdown clock={view.clock} paused={view.pause !== null} />
            <p class="instruction">{game.stage === 'answer' ? text.answerNow : text.voteNow}</p>
          </>
        )
      }
      right={
        acting && (
          <>
            <DoneCount view={view} done={game.done.length} total={game.participants.length} />
            <DoneList view={view} done={game.done} />
          </>
        )
      }
    >
      {cards || prompt}
      {game.stage === 'results' && complete && <Standings view={view} />}
    </Play>
  );
}
