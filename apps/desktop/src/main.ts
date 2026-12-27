import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import { startGame, type Folders, type Game } from './shell.ts';
import { update, UPDATES_URL } from './updates.ts';

/** The running game. An update swaps it for a new one while nobody has joined. */
let server: Game;

function openWindow(): BrowserWindow {
  // Turning spellchecking off for the window alone still downloads a dictionary.
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setSpellCheckerLanguages([]);

  // The app talks only to its own server.
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const { protocol, host } = new URL(details.url);
    const own = host === `localhost:${server.port}`;
    callback({
      cancel:
        (protocol === 'http:' ||
          protocol === 'ws:' ||
          protocol === 'https:' ||
          protocol === 'wss:') &&
        !own,
    });
  });

  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    backgroundColor: '#15171c',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      // Spellchecking would download dictionaries from the internet.
      spellcheck: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  let confirmed = false;
  window.on('close', (event) => {
    const { playerCount } = server.host.status();
    if (confirmed || playerCount === 0) return;
    event.preventDefault();
    const text = server.host.texts();
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      message: text.closeQuestion,
      detail: text.closeWarning,
      buttons: [text.keepOpen, text.close],
      defaultId: 0,
      cancelId: 0,
    });
    if (choice === 1) {
      confirmed = true;
      window.close();
    }
  });

  show(window);
  return window;
}

function show(window: BrowserWindow): void {
  void window.loadURL(`http://localhost:${server.port}/screen.html`);
}

/** Downloads newer packages and, if nobody has joined by then, carries on with them. */
async function lookForUpdates(folders: Folders, window: BrowserWindow): Promise<void> {
  const { builtIn, downloaded } = folders;
  if (!downloaded) return;
  // A session of its own, which the rule above for the pages does not cover.
  const internet = session.fromPartition('updates');
  // Without this, a new session fetches a spelling dictionary.
  internet.setSpellCheckerEnabled(false);
  internet.setSpellCheckerLanguages([]);
  const outcome = await update({
    url: (!app.isPackaged && process.env.COUCH_CHAOS_UPDATES_URL) || UPDATES_URL,
    publicKey: downloaded.publicKey,
    builtIn,
    store: downloaded.path,
    fetch: (url, init) => internet.fetch(url, { ...init, credentials: 'omit' }),
    idle: () => server.host.status().playerCount === 0,
  });
  if (outcome !== 'updated' || server.host.status().playerCount > 0) return;
  await server.close();
  server = await startGame(folders);
  show(window);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void app.whenReady().then(async () => {
    try {
      const data = app.getPath('userData');
      const folders: Folders = {
        builtIn: join(__dirname, 'packages'),
        downloaded: {
          path: join(data, 'packages'),
          publicKey: readFileSync(join(__dirname, 'update-key.pem'), 'utf8'),
        },
        data,
      };
      server = await startGame(folders);
      const window = openWindow();
      if (server.promptProblem) {
        void dialog.showMessageBox({ type: 'warning', message: server.promptProblem });
      }
      void lookForUpdates(folders, window).catch((error: unknown) => {
        dialog.showErrorBox('Couch Chaos', String(error));
      });
    } catch (error) {
      dialog.showErrorBox('Couch Chaos', String(error));
      app.quit();
    }
  });
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
}
