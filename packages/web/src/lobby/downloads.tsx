/**
 * The place in the header of "Choose a game" that holds "Download all", or while anything
 * downloads, how far it has come and Cancel. Never both. A removal takes the same place.
 */
import type { Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { Download, ScreenView } from '@couch-chaos/protocol';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { gameName } from './names.tsx';
import './downloads.css';

export const megabytes = (bytes: number, language: Language) =>
  new Intl.NumberFormat(language, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(bytes / 1024 / 1024);

/** A removal in the place of the downloads. How far it is cannot be told, and it is soon over. */
export function Removing(props: { label: string }) {
  return (
    <div class="downloads">
      <div class="fetched">
        <p>
          <span class="what">{props.label}</span>
        </p>
        <div class="bar removing" role="progressbar" aria-label={props.label}>
          <div />
        </div>
      </div>
    </div>
  );
}

export function Downloads(props: {
  view: ScreenView;
  text: Messages;
  /** The bytes "Download all" would fetch, or null where it is not offered. */
  offered: number | null;
  disabled: boolean;
  downloadAll(): void;
  cancel(): void;
}) {
  const { view, text } = props;
  const { library } = view;
  const running = library?.state === 'downloading';
  const place = useRef<HTMLDivElement>(null);
  // Read before the page changes, while what had the focus is still there.
  const focused = !!place.current?.contains(document.activeElement);
  const shown = useRef(running);

  // The focus follows from one button to the other, for keys and controllers.
  useLayoutEffect(() => {
    if (shown.current === running) return;
    shown.current = running;
    if (!focused) return;
    const next =
      place.current?.querySelector<HTMLElement>('button:not(:disabled)') ??
      place.current?.closest('dialog')?.querySelector<HTMLElement>('[data-back]');
    next?.focus();
  });

  let content = null;
  if (running) {
    const { download, batch } = library;
    if (download) {
      content = <Progress view={view} download={download} text={text} cancel={props.cancel} />;
    } else {
      // An app that is too old to say how far it is, or to stop.
      content = (
        <span>
          {batch?.total
            ? fill(text.downloadingAll, { done: String(batch.done), total: String(batch.total) })
            : text.downloading}
        </span>
      );
    }
  } else if (props.offered !== null) {
    content = (
      <button type="button" disabled={props.disabled} onClick={props.downloadAll}>
        {fill(text.downloadAll, { size: megabytes(props.offered, view.language) })}
      </button>
    );
  }
  return (
    <div class="downloads" ref={place}>
      {content}
    </div>
  );
}

function Progress(props: { view: ScreenView; download: Download; text: Messages; cancel(): void }) {
  const { view, download, text } = props;
  const { game, done, total, received, size } = download;
  const listed = view.library?.available.find((offer) => offer.id === game);
  // Nothing is known before the list of updates has arrived.
  const label = listed ? gameName(listed, view.language) : size ? text.updating : text.downloading;
  const count =
    total > 1 && done > 0 ? fill(text.gameOf, { done: String(done), total: String(total) }) : null;
  const amount = size
    ? fill(text.megabytesOf, {
        done: megabytes(received, view.language),
        total: megabytes(size, view.language),
      })
    : null;
  const percent = size ? Math.round((received / size) * 100) : 0;
  return (
    <>
      <div class="fetched">
        <p>
          <span class="what">{total > 1 ? (count ?? label) : label}</span>
          {amount && <span>{amount}</span>}
        </p>
        <div
          class="bar"
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={[count, amount].filter(Boolean).join(', ') || label}
        >
          <div style={{ width: `${percent}%` }} />
        </div>
      </div>
      <button type="button" aria-label={text.cancelDownload} onClick={props.cancel}>
        {text.cancel}
      </button>
    </>
  );
}
