import { join } from 'node:path';
import { app, BrowserWindow, dialog, session } from 'electron';
import { startGame, type Game } from './shell.ts';

function openWindow(server: Game): void {
  const home = `http://localhost:${server.port}`;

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

  void window.loadURL(`${home}/screen.html`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  void app.whenReady().then(async () => {
    try {
      const data = app.getPath('userData');
      const server = await startGame({
        builtIn: join(__dirname, 'packages'),
        downloaded: join(data, 'packages'),
        data,
      });
      openWindow(server);
      if (server.promptProblem) {
        void dialog.showMessageBox({ type: 'warning', message: server.promptProblem });
      }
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
