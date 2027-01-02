/** The drawing game on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerForm,
  ChoiceList,
  Countdown,
  HowToList,
  LANGUAGE_NAMES,
  newCommandId,
  Pad,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { MAX_TITLE_LENGTH, type Command, type PlayerGame } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** A command without the turn number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'turn'>
    : never
  : never;

export function Turn({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  const act = (action: Action) =>
    send({ type: 'game', id: newCommandId(), command: { ...action, turn: game.turn } });
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const paused = view.pause !== null;
  const clock = <Countdown clock={view.clock} paused={paused} />;
  const choices = (
    <ChoiceList
      choices={game.choices}
      lang={game.language}
      picking={game.stage === 'guess' && !game.artist && game.pick === null}
      closed={!online || paused}
      pick={game.pick}
      laugh={game.laugh}
      yours={text.yours}
      laughLabel={text.laugh}
      onPick={(cardId) => act({ kind: 'pick', cardId })}
      onLaugh={(cardId) => act({ kind: 'laugh', cardId })}
    />
  );

  switch (game.stage) {
    case 'draw':
      if (!game.prompt && game.offers.length > 0) {
        return (
          <>
            <p>{text.pickDrawing}</p>
            {clock}
            <ul class="choices">
              {game.offers.map((offer) => (
                <li key={offer.id}>
                  <button
                    type="button"
                    disabled={!online || paused}
                    onClick={() => act({ kind: 'choose', promptId: offer.id })}
                  >
                    {offer.prompt[language]}
                  </button>
                </li>
              ))}
            </ul>
          </>
        );
      }
      if (game.finished || !game.prompt) {
        return (
          <>
            <p>{text.drawn}</p>
            <p>{text.waitingForOthers}</p>
          </>
        );
      }
      return (
        <>
          <p>{text.draw}</p>
          <h2 data-testid="prompt">{game.prompt[language]}</h2>
          {clock}
          {/* A new round gets a new, empty pad. */}
          <Pad
            key={game.sheet}
            sheet={game.sheet}
            drawing={game.drawing}
            heard={game}
            text={text}
            online={online}
            paused={paused}
            part={(from, more) => act({ kind: 'part', from, text: more })}
            done={() => act({ kind: 'done' })}
          />
        </>
      );
    case 'title':
      if (game.artist) return <p>{text.yourDrawing}</p>;
      return (
        <>
          {clock}
          {game.answer === null ? (
            <AnswerForm
              key={game.turn}
              draftKey={`${game.sheet} ${game.turn}`}
              label={text.yourTitle}
              hint={fill(text.writeIn, { language: LANGUAGE_NAMES[game.language] })}
              alert={game.refused ? text.tryAnother : null}
              send={text.send}
              maxLength={MAX_TITLE_LENGTH}
              lang={game.language}
              online={online}
              ideas={{ list: game.ideas, language }}
              onDraft={(value) => act({ kind: 'draft', text: value })}
              onSubmit={(value) => act({ kind: 'title', text: value })}
            />
          ) : (
            <>
              <p>{text.sent}</p>
              <p class="answer caps" lang={game.language}>
                {game.answer}
              </p>
              <p>{text.waitingForOthers}</p>
            </>
          )}
        </>
      );
    case 'guess':
      return (
        <>
          {clock}
          <p>
            {game.artist ? text.yourDrawing : game.pick === null ? text.findTitle : text.picked}
          </p>
          {choices}
        </>
      );
    case 'reveal':
      return (
        <>
          <p>{MESSAGES[language].lookAtScreen}</p>
          {game.points !== null && <p>{fill(text.youGot, { points: String(game.points) })}</p>}
          {choices}
        </>
      );
    case 'laughs':
      return <p>{MESSAGES[language].lookAtScreen}</p>;
  }
}
