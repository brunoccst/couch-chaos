/**
 * The icon and steps of every published game, which the lobby shows for a game that is not
 * installed yet. Both come from the files the game itself draws them with.
 */
import { join } from 'node:path';
import { build } from 'esbuild';
import { LANGUAGES, type Language } from '../../packages/core/src/index.ts';
import type { Game } from './games.ts';

export type Catalogue = Record<string, { icon: string; steps: Record<Language, string[]> }>;

interface Parts {
  icon(): string;
  howToPlay(language: Language): string[];
}

/** One game's two functions, bundled without its screens, sounds or stylesheets. */
async function parts(root: string, game: Game): Promise<Parts> {
  const [file, name] = game.icon;
  const result = await build({
    stdin: {
      contents: `export { ${name} as icon } from './${file}';
export { howToPlay } from './ui/how-to.ts';`,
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
        const { icon, howToPlay } = await parts(root, game);
        const steps = Object.fromEntries(
          LANGUAGES.map((language) => [language, howToPlay(language)]),
        ) as Record<Language, string[]>;
        return [id, { icon: icon(), steps }] as const;
      }),
  );
  return Object.fromEntries(entries);
}
