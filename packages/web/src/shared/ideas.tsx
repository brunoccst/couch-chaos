/** Ready-made answers on a phone: a button, and behind it up to three to choose from. */
import type { Language } from '@couch-chaos/core';
import type { ComponentChildren } from 'preact';
import { MESSAGES } from '@couch-chaos/i18n';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Bulb } from './bulb.tsx';
import './ideas.css';

interface IdeaPickerProps {
  ideas: readonly string[];
  language: Language;
  /** The player chose one, to put in their field. */
  onSelect(idea: string): void;
  /** How an idea is shown, if not as its words: a picture with its number. */
  show?(idea: string, number: number): ComponentChildren;
}

export function IdeaPicker({ ideas, language, onSelect, show }: IdeaPickerProps) {
  const [open, setOpen] = useState(false);
  if (ideas.length === 0) return null;
  return (
    <>
      <button type="button" class="idea-button" onClick={() => setOpen(true)}>
        <Bulb /> {MESSAGES[language].needIdea}
      </button>
      {open && (
        <Ideas
          ideas={ideas}
          language={language}
          {...(show && { show })}
          onSelect={(idea) => {
            setOpen(false);
            onSelect(idea);
          }}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function Ideas({ ideas, language, onSelect, show, close }: IdeaPickerProps & { close(): void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [marked, setMarked] = useState<string | null>(null);
  const text = MESSAGES[language];
  useLayoutEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      class="ideas"
      aria-label={text.pickIdea}
      // Escape and the back button.
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div class="ideas-body">
        <h3>
          <Bulb /> {text.pickIdea}
        </h3>
        {ideas.map((idea, i) => (
          <button
            key={idea}
            type="button"
            class="idea"
            aria-pressed={marked === idea}
            onClick={() => setMarked(idea)}
          >
            {show ? show(idea, i + 1) : idea}
          </button>
        ))}
        <div class="ideas-actions">
          <button type="button" class="idea" onClick={close}>
            {text.cancel}
          </button>
          <button
            type="button"
            disabled={marked === null}
            onClick={() => marked !== null && onSelect(marked)}
          >
            {text.selectIdea}
          </button>
        </div>
      </div>
    </dialog>
  );
}
