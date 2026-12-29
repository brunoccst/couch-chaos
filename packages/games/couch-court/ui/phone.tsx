/** A lawyer's or a juror's phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  AnswerForm,
  Countdown,
  HowToList,
  newCommandId,
  SayLines,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { MAX_OBJECT_LENGTH, type Command, type PlayerGame, type Side } from '../src/index.ts';
import { TEXTS } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

/** A command without the trial number, which is added when it is sent. */
type Action = Command extends infer Each
  ? Each extends Command
    ? Omit<Each, 'trial'>
    : never
  : never;

const SIDES: readonly Side[] = ['prosecution', 'defence'];

export function Turn({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  const act = (action: Action) =>
    send({ type: 'game', id: newCommandId(), command: { ...action, trial: game.trial } });
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const closed = !online || view.pause !== null;
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const charge = (
    <p lang={game.language} data-testid="prompt">
      {fill(text.theCharge, { charge: game.charge })}
    </p>
  );
  const lookUp = <p>{MESSAGES[language].lookAtScreen}</p>;

  /** A lawyer's objects, to read and, while speaking, to put on the desk. */
  const objects = (label: string, action: 'present' | 'exhibit' | null) => (
    <>
      <p>{label}</p>
      <ul class="choices">
        {game.evidence.map((object) => (
          <li key={object.id}>
            <button
              type="button"
              lang={game.language}
              disabled={closed || action === null || (action === 'present' && object.shown)}
              aria-pressed={action === 'present' && object.shown}
              onClick={() => action && act({ kind: action, objectId: object.id })}
            >
              {object.text}
            </button>
          </li>
        ))}
      </ul>
    </>
  );

  if (game.side !== null) {
    const speaking = game.stage === game.side;
    if (game.picks) {
      return (
        <>
          {clock}
          {objects(text.pickExhibit, 'exhibit')}
        </>
      );
    }
    if (game.stage === 'evidence') {
      return (
        <>
          <p>{game.side === 'prosecution' ? text.youAccuse : text.youDefend}</p>
          {charge}
          <p>{text.getReady}</p>
        </>
      );
    }
    if (speaking || game.stage === 'prepare' || game.stage === 'prosecution') {
      return (
        <>
          <p>{game.side === 'prosecution' ? text.youAccuse : text.youDefend}</p>
          {charge}
          {clock}
          {objects(text.yourEvidence, speaking ? 'present' : null)}
          {speaking && (
            <button type="button" disabled={closed} onClick={() => act({ kind: 'rest' })}>
              {text.rest}
            </button>
          )}
          <SayLines lines={game.lines} language={language} lang={game.language} />
        </>
      );
    }
    return lookUp;
  }

  if (game.stage === 'evidence') {
    return (
      <>
        {charge}
        {clock}
        {game.answer === null ? (
          <AnswerForm
            key={game.trial}
            draftKey={`${game.trial} ${game.charge}`}
            label={text.yourObject}
            hint={text.objectHint}
            alert={null}
            send={text.send}
            maxLength={MAX_OBJECT_LENGTH}
            ideas={{ list: game.ideas, language }}
            lang={game.language}
            online={online}
            onDraft={(value) => act({ kind: 'draft', text: value })}
            onSubmit={(value) => act({ kind: 'object', text: value })}
          />
        ) : (
          <>
            <p>{text.sent}</p>
            <p>{text.waitingForOthers}</p>
          </>
        )}
      </>
    );
  }
  if (game.stage === 'vote') {
    return (
      <>
        <p>{game.vote === null ? text.voteNow : text.voted}</p>
        {clock}
        <ul class="choices">
          {SIDES.map((side) => (
            <li key={side}>
              <button
                type="button"
                disabled={closed || game.vote !== null}
                aria-pressed={game.vote === side}
                onClick={() => act({ kind: 'vote', side })}
              >
                {fill(text.lawyer, { side: text[side], name: game.lawyers[side] })}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  }
  return game.stage === 'prosecution' || game.stage === 'defence' ? <p>{text.listen}</p> : lookUp;
}
