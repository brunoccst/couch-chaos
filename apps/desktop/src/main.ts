import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import type { LibraryRequest } from '@couch-chaos/protocol';
import { librarian, type Librarian } from './librarian.ts';
import { PROMPTS_WRITTEN_FILE } from './prompts.ts';
import { buildNumber, replaceAppImage, runInstaller, selfUpdatePlatform } from './self-update.ts';
import { startGame, type Folders, type Game } from './shell.ts';
import { UPDATES_URL } from './updates.ts';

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

/** Starts the game, and the librarian that downloads for it while nobody has joined. */
async function run(folders: Required<Pick<Folders, 'builtIn' | 'downloaded' | 'data'>>) {
  const { builtIn, downloaded } = folders;
  // A session of its own, which the rule above for the pages does not cover.
  const internet = session.fromPartition('updates');
  // Without this, a new session fetches a spelling dictionary.
  internet.setSpellCheckerEnabled(false);
  internet.setSpellCheckerLanguages([]);

  let window: BrowserWindow | null = null;
  const books: Librarian = librarian(
    {
      url: (!app.isPackaged && process.env.COUCH_CHAOS_UPDATES_URL) || UPDATES_URL,
      publicKey: downloaded.publicKey,
      builtIn,
      store: downloaded.path,
      fetch: (url, init) => internet.fetch(url, { ...init, credentials: 'omit' }),
      idle: () => server.host.status().playerCount === 0,
      // Apps that carried games wrote this file on their first start.
      upgraded: existsSync(join(folders.data, PROMPTS_WRITTEN_FILE)),
      // Builds that are not numbered, as on a developer's machine, are left alone.
      ...(buildNumber(app.getVersion()) && {
        app: {
          build: buildNumber(app.getVersion()),
          platform: selfUpdatePlatform(process.platform, process.env),
        },
      }),
    },
    {
      changed: (library) => server.host.setLibrary(library),
      appReady: installApp,
      // Moves to the new packages at once if nobody has joined, or at the next start.
      async installed() {
        if (server.host.status().playerCount > 0) return;
        const settings = server.host.settings();
        const { port, pagesVersion } = server;
        await server.close();
        server = await startGame(folders, { ...start(), settings });
        // A window that is open finds the new server by itself. Only new pages need loading.
        if (window && (server.port !== port || server.pagesVersion !== pagesVersion)) show(window);
      },
    },
  );
  const start = () => ({
    library: books.current(),
    onRequest: (request: LibraryRequest) => void books.handle(request).catch(fail),
  });

  server = await startGame(folders, start());
  window = openWindow();
  if (server.promptProblem) {
    void dialog.showMessageBox({ type: 'warning', message: server.promptProblem });
  }
  void books.start().catch(fail);
}

function installApp(file: string): void {
  try {
    if (process.platform === 'win32') {
      runInstaller(file);
    } else {
      const running = process.env.APPIMAGE!;
      replaceAppImage(file, running);
      app.relaunch({ execPath: running });
    }
    app.quit();
  } catch (error) {
    fail(error);
  }
}

function fail(error: unknown): void {
  dialog.showErrorBox('Couch Chaos', String(error));
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void app.whenReady().then(async () => {
    try {
      const data = app.getPath('userData');
      await run({
        builtIn: join(__dirname, 'packages'),
        downloaded: {
          path: join(data, 'packages'),
          publicKey: readFileSync(join(__dirname, 'update-key.pem'), 'utf8'),
        },
        data,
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
