/**
 * How a running game fills the shared screen: the main thing large in the middle, and what to do,
 * the time and who is done in the room at its sides, where lines wrap and can be large.
 */
import type { PlayerId } from '@couch-chaos/core';
import type { ScreenView } from '@couch-chaos/protocol';
import type { ComponentChildren } from 'preact';
import { fill, MESSAGES } from '@couch-chaos/i18n';
import { Cushion } from './art/art.tsx';
import { Sticker } from './sticker.tsx';

export function Play(props: {
  /** A short line over everything, such as the round. */
  label: ComponentChildren;
  /** The question, when something else holds the middle. */
  heading?: ComponentChildren;
  /** The time and the instruction. */
  left?: ComponentChildren;
  /** Who is done. */
  right?: ComponentChildren;
  /** The middle holds cards to read, so it gets more room than the sides. */
  wide?: boolean;
  children: ComponentChildren;
}) {
  const { label, heading, left, right, wide, children } = props;
  return (
    <div class={['play', (left || right) && 'sided', wide && 'wide'].filter(Boolean).join(' ')}>
      <div class="play-head">
        <p class="label">{label}</p>
        {heading}
      </div>
      {left && <div class="play-left">{left}</div>}
      <div class="play-main">{children}</div>
      {right && <div class="play-right">{right}</div>}
    </div>
  );
}

/** How many are done, as a sticker. */
export function DoneCount({
  view,
  done,
  total,
}: {
  view: ScreenView;
  done: number;
  total: number;
}) {
  const messages = MESSAGES[view.language];
  return (
    <Sticker
      class="tally"
      testId="done"
      number={`${done}/${total}`}
      word={messages.doneWord}
      label={fill(messages.doneCount, { done: String(done), total: String(total) })}
    />
  );
}

/** The characters of those who are done. */
export function DoneList({ view, done }: { view: ScreenView; done: readonly PlayerId[] }) {
  return (
    <ul class="done">
      {view.players
        .filter((player) => done.includes(player.id))
        .map((player) => (
          <li key={player.id}>
            <Cushion seat={player.seat} bot={player.bot} mood="done" class="small-cushion" />
            <span class="name">{player.name} ✓</span>
          </li>
        ))}
    </ul>
  );
}
