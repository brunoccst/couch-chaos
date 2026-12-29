/** One round on a phone. */
import { fill, MESSAGES } from '@couch-chaos/i18n';
import {
  Countdown,
  HowToList,
  newCommandId,
  SayLines,
  type PhoneProps,
} from '@couch-chaos/web/kit';
import { useState } from 'preact/hooks';
import type { PlayerGame, TableTreat } from '../src/index.ts';
import { TEXTS, type GameTexts } from '../src/texts.ts';
import { howToPlay } from './how-to.ts';

interface Props {
  table: readonly TableTreat[];
  text: GameTexts;
  language: PhoneProps['language'];
  closed: boolean;
  onPick(id: string): void;
}

function Treats({ table, text, language, closed, onPick }: Props) {
  return (
    <ul class="choices">
      {table.map((treat) => (
        <li key={treat.id}>
          <button type="button" disabled={closed} onClick={() => onPick(treat.id)}>
            {treat[language]}
            <small> ({fill(text.worth, { points: String(treat.value) })})</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function Round({ view, language, online, send }: PhoneProps) {
  const game = view.game as PlayerGame;
  const text = TEXTS[language];
  // Belongs to one round, so that a fork chosen but never used is not carried on.
  const [forkRound, setForkRound] = useState(0);
  const fork = forkRound === game.round;
  if (game.waiting) {
    return (
      <>
        <p>{MESSAGES[language].nextRound}</p>
        <HowToList steps={howToPlay(language)} />
      </>
    );
  }
  const name = (id: string | null) => game.table.find((treat) => treat.id === id)?.[language];
  const closed = !online || view.pause !== null;
  const clock = <Countdown clock={view.clock} paused={view.pause !== null} />;
  const craving = game.craving !== null && (
    <p data-testid="craving">{fill(text.craving, { treat: name(game.craving) ?? '' })}</p>
  );
  const said = game.announced !== null && (
    <p>{fill(text.announced, { treat: name(game.announced) ?? '' })}</p>
  );
  const command = (body: object) =>
    send({ type: 'game', id: newCommandId(), command: { ...body, round: game.round } });

  switch (game.stage) {
    case 'announce':
      return (
        <>
          {craving}
          {clock}
          {game.announced === null ? (
            <>
              <h2>{text.announceAsk}</h2>
              <Treats
                table={game.table}
                text={text}
                language={language}
                closed={closed}
                onPick={(treat) => command({ kind: 'announce', treat })}
              />
            </>
          ) : (
            said
          )}
        </>
      );
    case 'talk':
      return (
        <>
          {craving}
          {said}
          {clock}
          <h2>{text.talk}</h2>
          <SayLines lines={game.lines.map((line) => line[language])} language={language} />
        </>
      );
    case 'grab':
      return (
        <>
          {craving}
          {said}
          {clock}
          {game.grabbed === null ? (
            <>
              <h2>{text.grabAsk}</h2>
              {game.hasFork ? (
                <label>
                  <input
                    type="checkbox"
                    checked={fork}
                    onChange={(event) => setForkRound(event.currentTarget.checked ? game.round : 0)}
                  />{' '}
                  {text.fork}
                </label>
              ) : (
                <p>{text.noFork}</p>
              )}
              <Treats
                table={game.table}
                text={text}
                language={language}
                closed={closed}
                onPick={(treat) => command({ kind: 'grab', treat, fork })}
              />
            </>
          ) : (
            <>
              <p data-testid="grabbed">{fill(text.grabbed, { treat: name(game.grabbed) ?? '' })}</p>
              {game.forked && <p>{text.forked}</p>}
            </>
          )}
        </>
      );
    case 'reveal':
      return (
        <>
          <p>{MESSAGES[language].lookAtScreen}</p>
          {game.points !== null && <p>{fill(text.youGot, { points: String(game.points) })}</p>}
        </>
      );
  }
}
