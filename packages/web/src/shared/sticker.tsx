/** A large round number with a word under it: votes, points, and how many are done. */

interface StickerProps {
  number: string | number;
  word: string;
  /** What a screen reader says, when the number and the word alone are not the whole phrase. */
  label?: string;
  class?: string;
  testId?: string;
}

export function Sticker({ number, word, label, class: extra, testId }: StickerProps) {
  const digits = String(number);
  const size = digits.length > 3 ? 'longest' : digits.length > 2 ? 'long' : '';
  return (
    <span
      class={['sticker', digits === '0' && 'zero', size, word.length > 7 && 'wordy', extra]
        .filter(Boolean)
        .join(' ')}
      role="img"
      aria-label={label ?? `${digits} ${word}`}
      data-testid={testId}
    >
      <b>{digits}</b>
      <small>{word}</small>
    </span>
  );
}
