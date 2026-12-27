import { join } from 'node:path';
import { startGame } from './shell.ts';

/** The server without a window, for tests and development. Open /screen.html in a browser. */
void startGame({ builtIn: join(__dirname, 'packages') }).then(({ port }) => {
  console.log(`http://localhost:${port}/screen.html`);
});
