/**
 * The icon, steps and filter words of every published game. The lobby shows the first two for
 * a game that is not installed yet, and sorts all games by the third. Each comes from the
 * game's own files.
 */
import { join } from 'node:path';
import { build } from 'esbuild';
import {
  LANGUAGES,
  type About,
  type Filter,
  type Language,
} from '../../packages/core/src/index.ts';
import type { Game } from './games.ts';

export type Catalogue = Record<
  string,
  { icon: string; steps: Record<Language, string[]>; filters: readonly Filter[] }
>;

interface Parts {
  icon(): string;
  howToPlay(language: Language): string[];
  about: About;
}

/** What the catalogue takes from one game, bundled without its screens, sounds or stylesheets. */
async function parts(root: string, game: Game): Promise<Parts> {
  const [file, name] = game.icon;
  const result = await build({
    stdin: {
      contents: `export { ${name} as icon } from './${file}';
export { howToPlay } from './ui/how-to.ts';
export { about } from './about.ts';`,
      resolveDir: join(root, game.folder),
      loader: 'ts',
    },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'neutral',
    logLevel: 'warning',
  });
  const source = Buffer.from(result.outputFiles[0]!.text).toString('base64');
  return (await import(/* @vite-ignore */ `data:text/javascript;base64,${source}`)) as Parts;
}

export async function catalogue(root: string, games: Record<string, Game>): Promise<Catalogue> {
  const entries = await Promise.all(
    Object.entries(games)
      .filter(([, game]) => game.ships !== 'later')
      .map(async ([id, game]) => {
        const { icon, howToPlay, about } = await parts(root, game);
        const steps = Object.fromEntries(
          LANGUAGES.map((language) => [language, howToPlay(language)]),
        ) as Record<Language, string[]>;
        return [id, { icon: icon(), steps, filters: about.filters }] as const;
      }),
  );
  return Object.fromEntries(entries);
}
