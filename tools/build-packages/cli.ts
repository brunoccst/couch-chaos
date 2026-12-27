/**
 * Builds the shared content and the games into dist-packages/, one folder each, which the apps
 * carry inside them. Build the web package first.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import preact from '@preact/preset-vite';
import { build as bundle } from 'esbuild';
import { build as vite } from 'vite';
import {
  CONTENT_API,
  CONTENT_ID,
  MANIFEST_FILE,
  SHELL_API,
} from '../../packages/packs/src/index.ts';

const root = join(import.meta.dirname, '../..');
const out = join(root, 'dist-packages');
const testOut = join(root, 'dist-test-packages');
/**
 * When the sources were committed, in seconds, so that both apps and the published updates give
 * the same sources the same version. BUILD_NUMBER overrides it.
 */
const version = Number(
  process.env.BUILD_NUMBER ??
    execFileSync('git', ['log', '-1', '--format=%ct'], { cwd: root }).toString().trim(),
);

interface Game {
  /** From the repository root: the game's folder, with src/rules.ts and ui/index.tsx. */
  folder: string;
  /** From the repository root: the file that holds its editable content. */
  content: string;
  names: Record<string, string>;
}

const GAMES: Record<string, Game> = {
  'bad-answers': {
    folder: 'packages/games/bad-answers',
    content: 'content/prompts.json',
    names: { en: 'Bad Answers Only', de: 'Nur schlechte Antworten', 'pt-BR': 'Só respostas ruins' },
  },
  'suspiciously-true': {
    folder: 'packages/games/suspiciously-true',
    content: 'content/suspiciously-true/facts.json',
    names: { en: 'Suspiciously True', de: 'Verdächtig wahr', 'pt-BR': 'Suspeito, mas verdade' },
  },
  'thats-not-a-horse': {
    folder: 'packages/games/thats-not-a-horse',
    content: 'content/thats-not-a-horse/prompts.json',
    names: { en: 'That’s Not a Horse', de: 'Das ist kein Pferd', 'pt-BR': 'Isso não é um cavalo' },
  },
};

/** Never published. The tests use it to show that a new game arrives without an installation. */
const TEST_GAMES: Record<string, Game> = {
  'tap-first': {
    folder: 'tests/games/tap-first',
    content: 'tests/games/tap-first/content.json',
    names: { en: 'Tap First', de: 'Tipp zuerst', 'pt-BR': 'Toque primeiro' },
  },
};

/** A script for the host's JavaScript engine. Both of Android's engines understand this. */
const script = (entry: string, outfile: string) =>
  bundle({
    entryPoints: [join(root, entry)],
    outfile,
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: true,
    legalComments: 'none',
  });

function manifest(folder: string, id: string, names?: Record<string, string>): void {
  writeFileSync(
    join(folder, MANIFEST_FILE),
    `${JSON.stringify({ id, version, shell: SHELL_API, content: CONTENT_API, names })}\n`,
  );
}

rmSync(out, { recursive: true, force: true });

const content = join(out, CONTENT_ID);
mkdirSync(content, { recursive: true });
cpSync(join(root, 'packages/web/dist'), join(content, 'web'), { recursive: true });
await script('packages/android-host/src/main.ts', join(content, 'host.js'));
manifest(content, CONTENT_ID);

async function buildGame(into: string, id: string, { folder, content, names }: Game) {
  const game = join(into, id);
  await vite({
    configFile: false,
    root: join(root, folder, 'ui'),
    // Files are found next to the script, wherever the host serves it.
    base: './',
    plugins: [preact()],
    logLevel: 'warn',
    build: {
      outDir: game,
      emptyOutDir: true,
      target: ['chrome74', 'safari13', 'firefox78'],
      assetsDir: 'assets',
      assetsInlineLimit: 0,
      modulePreload: false,
      rolldownOptions: {
        input: join(root, folder, 'ui/index.tsx'),
        preserveEntrySignatures: 'strict',
        output: {
          entryFileNames: 'ui.js',
          // The pages load a game's stylesheet by this name, next to its script.
          assetFileNames: (asset) =>
            asset.names.some((name) => name.endsWith('.css'))
              ? 'ui.css'
              : 'assets/[name]-[hash][extname]',
        },
      },
    },
  });
  // A game without a stylesheet of its own still has the file the pages ask for.
  if (!existsSync(join(game, 'ui.css'))) writeFileSync(join(game, 'ui.css'), '');
  // A font's licence travels with the font.
  const fonts = join(root, folder, 'ui/fonts');
  if (existsSync(fonts)) {
    for (const file of readdirSync(fonts).filter((name) => name.startsWith('LICENSE-'))) {
      cpSync(join(fonts, file), join(game, 'assets', file));
    }
  }
  await script(`${folder}/src/rules.ts`, join(game, 'rules.js'));
  cpSync(join(root, content), join(game, 'content.json'));
  manifest(game, id, names);
}

for (const [id, game] of Object.entries(GAMES)) await buildGame(out, id, game);

rmSync(testOut, { recursive: true, force: true });
for (const [id, game] of Object.entries(TEST_GAMES)) await buildGame(testOut, id, game);

console.log(
  `dist-packages: version ${version} of ${[CONTENT_ID, ...Object.keys(GAMES)].join(', ')}`,
);
