/**
 * The row of words above the games, such as "Drawing". Only the games that have every pressed
 * word stay. A word that would leave none cannot be pressed, so the list is never empty. The
 * choice is forgotten when the window closes.
 */
import { FILTERS, type Filter } from '@couch-chaos/core';
import type { Messages } from '@couch-chaos/i18n';
import { useState } from 'preact/hooks';
import './filter.css';
import type { Catalogue } from './use-catalogue.ts';

const LABELS = {
  drawing: 'filterDrawing',
  writing: 'filterWriting',
  talking: 'filterTalking',
  bluffing: 'filterBluffing',
  memory: 'filterMemory',
  friends: 'filterFriends',
  'no-typing': 'filterNoTyping',
  teamwork: 'filterTeamwork',
  'quick-fingers': 'filterQuickFingers',
} as const satisfies Record<Filter, keyof Messages>;

export function useFilter(catalogue: Catalogue | null, listed: readonly { id: string }[]) {
  const [pressed, setPressed] = useState<Filter[]>([]);
  const has = (id: string, words: Filter[]) =>
    words.every((word) => catalogue?.[id]?.filters?.includes(word));
  const count = (words: Filter[]) => listed.filter(({ id }) => has(id, words)).length;
  // The games can change under the filter, such as when the only one that fits is removed.
  const on = count(pressed) > 0 ? pressed : [];
  return {
    fits: (id: string) => has(id, on),
    row: {
      // The words that any game has, installed or not.
      words: FILTERS.filter((word) =>
        Object.values(catalogue ?? {}).some((game) => game?.filters?.includes(word)),
      ),
      on,
      total: listed.length,
      count,
      set: setPressed,
    },
  };
}

export function FilterRow(props: ReturnType<typeof useFilter>['row'] & { text: Messages }) {
  const { words, on, total, count, set, text } = props;
  if (words.length === 0 || total === 0) return null;
  return (
    <div class="filter" role="group" aria-label={text.filter}>
      <button type="button" aria-pressed={on.length === 0} onClick={() => set([])}>
        {text.allGames} <b>{total}</b>
      </button>
      {words.map((word) => {
        const pressed = on.includes(word);
        // How many games pressing it leaves, or how many are left while it is pressed.
        const left = count(pressed ? on : [...on, word]);
        return (
          <button
            key={word}
            type="button"
            aria-pressed={pressed}
            disabled={left === 0}
            onClick={() => set(pressed ? on.filter((other) => other !== word) : [...on, word])}
          >
            {text[LABELS[word]]} <b>{left}</b>
          </button>
        );
      })}
    </div>
  );
}
