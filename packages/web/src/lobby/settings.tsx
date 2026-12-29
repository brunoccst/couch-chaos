/** Sound, language, app updates and animations. */
import { isLanguage, LANGUAGES, type Language } from '@couch-chaos/core';
import { fill, type Messages } from '@couch-chaos/i18n';
import type { ClientMessage, LibraryRequest, ScreenView } from '@couch-chaos/protocol';
import { useEffect, useRef, useState } from 'preact/hooks';
import { newCommandId } from '../connection.ts';
import { LANGUAGE_NAMES } from '../languages.ts';
import type { Motion } from '../motion/motion.tsx';
import type { Sound } from '../sound/sound.tsx';
import { Card } from './card.tsx';

export function SettingsCard({
  view,
  text,
  send,
  sound,
  motion,
  close,
}: {
  view: ScreenView;
  text: Messages;
  send(message: ClientMessage): void;
  sound: Sound;
  motion: Motion;
  close(): void;
}) {
  // Sound and animations change at once, so that they can be tried. These bring them back.
  const [before] = useState(() => ({ volumes: sound.volumes, calm: motion.calm }));
  // Null until changed here, so that Save undoes nothing that another screen changed.
  const [language, setLanguage] = useState<Language | null>(null);
  const [auto, setAuto] = useState<boolean | null>(null);
  const saved = useRef(false);
  /** Whether sound or animations were changed here, and not only by a phone. */
  const touched = useRef(false);
  const restore = useRef(() => {});

  const { volumes } = sound;
  const change: Sound['change'] = (next) => {
    touched.current = true;
    sound.change(next);
  };
  const setCalm = (calm: boolean) => {
    touched.current = true;
    motion.setCalm(calm);
  };
  const { library } = view;
  const soundChanged =
    volumes.music !== before.volumes.music ||
    volumes.effects !== before.volumes.effects ||
    volumes.muted !== before.volumes.muted;
  const calmChanged = motion.calm !== before.calm;
  restore.current = () => {
    if (!touched.current) return;
    if (soundChanged) sound.change(before.volumes);
    if (calmChanged) motion.setCalm(before.calm);
  };
  // However the card closes, what was not saved is undone, also if the game starts.
  useEffect(
    () => () => {
      if (!saved.current) restore.current();
    },
    [],
  );

  const newLanguage = language !== null && language !== view.language ? language : null;
  const newAuto = auto !== null && auto !== library?.auto ? auto : null;
  const ask = (request: LibraryRequest) => send({ type: 'library', id: newCommandId(), request });

  const save = () => {
    saved.current = true;
    if (newLanguage) send({ type: 'set-language', id: newCommandId(), language: newLanguage });
    if (newAuto !== null) ask({ do: 'set-auto', on: newAuto });
  };

  const slider = (key: 'music' | 'effects', label: string) => (
    <label>
      {label}
      <input
        type="range"
        min={0}
        max={1}
        step={0.1}
        value={volumes[key]}
        onInput={(event) => change({ [key]: Number(event.currentTarget.value) })}
      />
    </label>
  );

  return (
    <Card
      title={text.settings}
      text={text}
      close={close}
      dirty={
        (touched.current && (soundChanged || calmChanged)) ||
        newLanguage !== null ||
        newAuto !== null
      }
      save={save}
    >
      <div class="sections">
        <div class="column">
          <section>
            <h3>{text.sound}</h3>
            {slider('music', text.music)}
            {slider('effects', text.effects)}
            <label class="check">
              <input
                type="checkbox"
                checked={volumes.muted}
                onChange={(event) => change({ muted: event.currentTarget.checked })}
              />
              {text.muteAll}
            </label>
          </section>
          <section>
            <h3>{text.animations}</h3>
            <label class="check">
              <input
                type="checkbox"
                checked={motion.calm}
                onChange={(event) => setCalm(event.currentTarget.checked)}
              />
              {text.calm}
            </label>
          </section>
        </div>
        {view.canControl && (
          <div class="column">
            <section>
              {/* The heading names the list, so it needs no label of its own to be seen. */}
              <h3 id="language">{text.language}</h3>
              <select
                aria-labelledby="language"
                value={language ?? view.language}
                onChange={(event) => {
                  const next = event.currentTarget.value;
                  if (isLanguage(next)) setLanguage(next);
                }}
              >
                {LANGUAGES.map((code) => (
                  <option key={code} value={code}>
                    {LANGUAGE_NAMES[code]}
                  </option>
                ))}
              </select>
            </section>
            {library && (
              <AppUpdates
                view={view}
                text={text}
                ask={ask}
                auto={auto ?? library.auto}
                setAuto={setAuto}
              />
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

/** Looking for a newer app and installing one happen at once. Only the switch waits for Save. */
function AppUpdates({
  view,
  text,
  ask,
  auto,
  setAuto,
}: {
  view: ScreenView;
  text: Messages;
  ask(request: LibraryRequest): void;
  auto: boolean;
  setAuto(on: boolean): void;
}) {
  const library = view.library!;
  const { app } = library;
  // Bots do not count: nothing of theirs is lost.
  const empty = view.players.every((player) => player.bot);
  // An app from before the app's own check only knows the check for everything.
  const own = library.appCheck !== undefined;
  const state = own ? library.appCheck! : library.state;
  const busy =
    library.state === 'checking' || library.state === 'downloading' || state === 'checking';
  const status =
    state === 'checking'
      ? text.checking
      : library.state === 'downloading'
        ? text.downloading
        : state === 'failed'
          ? text.updateFailed
          : state === 'up-to-date' && !app
            ? text.appUpToDate
            : null;

  return (
    <section>
      <h3>{text.appUpdates}</h3>
      <button
        type="button"
        disabled={!empty || busy}
        onClick={() => ask({ do: own ? 'check-app' : 'check' })}
      >
        {text.checkApp}
      </button>
      {status && <p role="status">{status}</p>}
      {app && (
        <div class="app-update">
          <p>{fill(text.appAvailable, { version: app.version })}</p>
          {app.canInstall ? (
            <button
              type="button"
              disabled={!empty || busy}
              onClick={() => ask({ do: 'update-app' })}
            >
              {fill(text.updateApp, { size: (app.size / 1024 / 1024).toFixed(1) })}
            </button>
          ) : (
            <p class="small">{text.appByHand}</p>
          )}
        </div>
      )}
      <label class="check">
        <input
          type="checkbox"
          checked={auto}
          onChange={(event) => setAuto(event.currentTarget.checked)}
        />
        {text.autoUpdates}
      </label>
      {!empty && <p class="small">{text.emptyLobbyOnly}</p>}
    </section>
  );
}
