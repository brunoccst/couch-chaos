import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { librarian, type Librarian } from './librarian.ts';

it('takes the next request as soon as it has told how the last one ended', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'couch-chaos-librarian-'));
  let asked = 0;
  let again = true;
  const books: Librarian = librarian(
    {
      url: 'https://updates.test/',
      publicKey: '',
      builtIn: folder,
      store: join(folder, 'store'),
      fetch: () => {
        asked += 1;
        return Promise.reject(new Error('offline'));
      },
      idle: () => true,
    },
    {
      changed(library) {
        // As a press on the button that has just come back does.
        if (library.appCheck === 'failed' && again) {
          again = false;
          void books.handle({ do: 'check-app' });
        }
      },
      installed: () => Promise.resolve(),
    },
  );
  await books.handle({ do: 'check-app' });
  await expect.poll(() => asked).toBe(2);
  rmSync(folder, { recursive: true, force: true });
});
