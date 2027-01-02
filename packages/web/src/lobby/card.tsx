/** A large card over the darkened lobby: Back on top, and Cancel and Save below. */
import type { Messages } from '@couch-chaos/i18n';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import './card.css';

export function Card(props: {
  title: string;
  /** Games and the steps fill most of the screen. Other cards are as large as what is on them. */
  size?: 'full' | 'fit';
  text: Messages;
  /** Unsaved changes, which Back asks about. */
  dirty?: boolean;
  /** Left out where there is nothing to save, which leaves only Back. */
  save?: () => void;
  close(): void;
  /** Stays beside the title while the content scrolls: in the middle, and at the right end. */
  middle?: ComponentChildren;
  end?: ComponentChildren;
  /** Said at the left of the buttons below. */
  note?: ComponentChildren;
  children: ComponentChildren;
}) {
  const { title, text, dirty, save, close, middle, end, note } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [asking, setAsking] = useState(false);

  useLayoutEffect(() => {
    const opener = document.activeElement;
    const card = dialog.current!;
    card.showModal();
    return () => {
      card.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  const saveAndClose = () => {
    save?.();
    close();
  };
  const back = () => {
    if (asking) setAsking(false);
    else if (dirty) setAsking(true);
    else close();
  };

  return (
    <dialog
      ref={dialog}
      class={`card ${props.size ?? 'fit'}`}
      aria-label={title}
      // A tap on the darkened lobby does nothing, so that a stray one loses nothing.
      onCancel={(event) => {
        event.preventDefault();
        back();
      }}
    >
      <header class={middle === undefined ? undefined : 'spread'}>
        <div class="title">
          <button type="button" data-back onClick={back}>
            ← {text.back}
          </button>
          <h2>{title}</h2>
        </div>
        {middle !== undefined && (
          <>
            <div class="middle">{middle}</div>
            <div class="end">{end}</div>
          </>
        )}
      </header>
      <div class="card-body">{props.children}</div>
      {save && (
        <footer>
          {note && <p class="note">{note}</p>}
          {asking && dirty ? (
            <>
              <p role="alert">{text.saveQuestion}</p>
              <button type="button" onClick={close}>
                {text.dontSave}
              </button>
            </>
          ) : (
            <button type="button" onClick={close}>
              {text.cancel}
            </button>
          )}
          <button type="button" class="save" onClick={saveAndClose}>
            {text.saveChanges}
          </button>
        </footer>
      )}
    </dialog>
  );
}
