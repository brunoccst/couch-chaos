/** Ready-made answers on a phone: a button, and behind it up to three to choose from. */
import type { Language } from '@couch-chaos/core';
import { MESSAGES } from '@couch-chaos/i18n';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import './ideas.css';

interface IdeaPickerProps {
  ideas: readonly string[];
  language: Language;
  /** The player chose one, to put in their field. */
  onSelect(idea: string): void;
}

export function IdeaPicker({ ideas, language, onSelect }: IdeaPickerProps) {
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

function Ideas({ ideas, language, onSelect, close }: IdeaPickerProps & { close(): void }) {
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
        {ideas.map((idea) => (
          <button
            key={idea}
            type="button"
            class="idea"
            aria-pressed={marked === idea}
            onClick={() => setMarked(idea)}
          >
            {idea}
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

function Bulb() {
  return (
    <svg class="bulb" viewBox="0 0 20 26" aria-hidden="true">
      <path
        d="M10 2a8 8 0 0 0-4.5 14.6c.8.6 1.3 1.4 1.4 2.4h6.2c.1-1 .6-1.8 1.4-2.4A8 8 0 0 0 10 2Z"
        fill="#ffd23f"
        stroke="#21162b"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <path d="M7 22h6M8 24.5h4" stroke="#21162b" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}
