/** What the games share in which players invent answers to hide the true one. */
import type { Language, PlayerId } from '@couch-chaos/core';
import type { ScreenView } from '@couch-chaos/protocol';
import { fill } from '@couch-chaos/i18n';
import { useEffect, useRef, useState } from 'preact/hooks';
import { load, save } from '../storage.ts';
import { IdeaPicker } from './ideas.tsx';
import { Sticker } from './sticker.tsx';

/** How long typing must rest before the host is told, in case time runs out. */
const DRAFT_DELAY_MS = 300;

export function playerNames(view: ScreenView, ids: readonly PlayerId[]): string {
  return ids
    .flatMap((id) => view.players.find((player) => player.id === id)?.name ?? [])
    .join(', ');
}

/** The grid of answers on the shared screen, by how many there are. */
export function cardsClass(count: number): string {
  return count > 6 ? 'cards many' : count > 4 ? 'cards several' : 'cards';
}

interface AnswerFormProps {
  /** Tells a saved half-typed answer apart from one to an earlier question. */
  draftKey: string;
  label: string;
  hint: string;
  /** Shown once the host has refused the last answer, else null. */
  alert: string | null;
  send: string;
  maxLength: number;
  /** The language to write in. */
  lang: string;
  online: boolean;
  /** Ready-made answers, and the language of the phone's buttons. */
  ideas?: { list: readonly string[]; language: Language };
  onDraft(text: string): void;
  onSubmit(text: string): void;
}

export function AnswerForm(props: AnswerFormProps) {
  const [answer, setAnswer] = useState(() => {
    // An unfinished answer survives a reload.
    const [savedKey, savedText] = (load('draft') ?? '\n').split('\n');
    return savedKey === props.draftKey ? (savedText ?? '') : '';
  });
  const timer = useRef<number>(undefined);

  // Also tells the host again after a reconnect, in case the last words were lost.
  useEffect(() => {
    if (props.online && answer !== '') props.onDraft(answer);
  }, [props.online]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const write = (value: string) => {
    setAnswer(value);
    save('draft', `${props.draftKey}\n${value}`);
    window.clearTimeout(timer.current);
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        window.clearTimeout(timer.current);
        props.onSubmit(answer);
      }}
    >
      <label for="answer">{props.label}</label>
      <p class="small">{props.hint}</p>
      <input
        id="answer"
        lang={props.lang}
        autocomplete="off"
        maxLength={props.maxLength}
        required
        value={answer}
        onInput={(event) => {
          const value = event.currentTarget.value;
          write(value);
          timer.current = window.setTimeout(() => props.onDraft(value), DRAFT_DELAY_MS);
        }}
      />
      <small>
        {answer.length}/{props.maxLength}
      </small>
      {props.alert !== null && <p role="alert">{props.alert}</p>}
      {props.ideas && (
        <IdeaPicker
          ideas={props.ideas.list}
          language={props.ideas.language}
          onSelect={(idea) => {
            write(idea);
            props.onDraft(idea);
          }}
        />
      )}
      <button type="submit" disabled={!props.online}>
        {props.send}
      </button>
    </form>
  );
}

interface ChoiceListProps {
  choices: readonly { id: string; text: string; own: boolean }[];
  lang: string;
  /** True while this player still has to choose. */
  picking: boolean;
  /** True while nothing can be sent. */
  closed: boolean;
  pick: string | null;
  laugh: string | null;
  yours: string;
  laughLabel: string;
  onPick(id: string): void;
  onLaugh(id: string): void;
}

/** The answers on a phone: one to pick, and afterwards one to laugh at. */
export function ChoiceList(props: ChoiceListProps) {
  return (
    <ul class="choices">
      {props.choices.map((choice) => (
        <li key={choice.id}>
          <button
            type="button"
            class="caps"
            lang={props.lang}
            disabled={!props.picking || choice.own || props.closed}
            aria-pressed={props.pick === choice.id}
            onClick={() => props.onPick(choice.id)}
          >
            {choice.text}
            {choice.own && <small> ({props.yours})</small>}
          </button>
          {!props.picking && !choice.own && (
            <button
              type="button"
              aria-label={`${props.laughLabel} ${choice.text}`}
              aria-pressed={props.laugh === choice.id}
              disabled={props.laugh !== null || props.closed}
              onClick={() => props.onLaugh(choice.id)}
            >
              {props.laughLabel}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

export interface ResultTexts {
  truth: string;
  foundBy: string;
  nobodyFound: string;
  lieBy: string;
  madeByGame: string;
  fooled: string;
  fooledNobody: string;
  /** Under the number on the sticker. */
  fooledWord: string;
  foundWord: string;
}

interface AnswerCardsProps {
  view: ScreenView;
  cards: readonly {
    id: string;
    text: string;
    result: {
      kind: 'truth' | 'lie' | 'decoy';
      authors: PlayerId[];
      pickedBy: PlayerId[];
    } | null;
  }[];
  lang: string;
  texts: ResultTexts;
}

/** The answers on the shared screen, with who wrote and who picked each once revealed. */
export function AnswerCards({ view, cards, lang, texts }: AnswerCardsProps) {
  return (
    <ul class={cardsClass(cards.length)} data-testid="cards">
      {cards.map(({ id, text, result }) => {
        const pickers = result ? playerNames(view, result.pickedBy) : '';
        return (
          <li
            key={id}
            class={result?.kind === 'truth' ? 'winner' : ''}
            data-kind={result?.kind}
            data-fooled={result?.pickedBy.length}
          >
            <p class="answer caps" lang={lang}>
              {text}
            </p>
            {result?.kind === 'truth' && (
              <p class="result">
                <Sticker number={result.pickedBy.length} word={texts.foundWord} />
                <span>
                  <strong>{texts.truth}</strong>{' '}
                  {pickers ? fill(texts.foundBy, { names: pickers }) : texts.nobodyFound}
                </span>
              </p>
            )}
            {result && result.kind !== 'truth' && (
              <p class="result">
                <Sticker number={result.pickedBy.length} word={texts.fooledWord} />
                <span>
                  {result.kind === 'decoy'
                    ? texts.madeByGame
                    : fill(texts.lieBy, { names: playerNames(view, result.authors) })}{' '}
                  {pickers ? fill(texts.fooled, { names: pickers }) : texts.fooledNobody}
                </span>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
