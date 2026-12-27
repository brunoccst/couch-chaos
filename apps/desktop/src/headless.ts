import { join } from 'node:path';
import { startGame } from './shell.ts';

/** The server without a window, for tests and development. Open /screen.html in a browser. */
void startGame(join(__dirname, 'web')).then(({ port }) => {
  console.log(`http://localhost:${port}/screen.html`);
});
