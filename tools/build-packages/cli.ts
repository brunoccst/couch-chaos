/**
 * Builds the shared content and the games into dist-packages/, one folder each, which the apps
 * carry inside them. Build the web package first.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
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
/**
 * When the sources were committed, in seconds, so that both apps and the published updates give
 * the same sources the same version. BUILD_NUMBER overrides it.
 */
const version = Number(
  process.env.BUILD_NUMBER ??
    execFileSync('git', ['log', '-1', '--format=%ct'], { cwd: root }).toString().trim(),
);

/** Each game and the file, from the repository root, that holds its editable content. */
const GAMES: Record<string, string> = { 'bad-answers': 'content/prompts.json' };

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

function manifest(folder: string, id: string): void {
  writeFileSync(
    join(folder, MANIFEST_FILE),
    `${JSON.stringify({ id, version, shell: SHELL_API, content: CONTENT_API })}\n`,
  );
}

rmSync(out, { recursive: true, force: true });

const content = join(out, CONTENT_ID);
mkdirSync(content, { recursive: true });
cpSync(join(root, 'packages/web/dist'), join(content, 'web'), { recursive: true });
await script('packages/android-host/src/main.ts', join(content, 'host.js'));
manifest(content, CONTENT_ID);

for (const [id, data] of Object.entries(GAMES)) {
  const game = join(out, id);
  await vite({
    configFile: false,
    root: join(root, 'packages/games', id, 'ui'),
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
        input: join(root, 'packages/games', id, 'ui/index.tsx'),
        preserveEntrySignatures: 'strict',
        output: { entryFileNames: 'ui.js', assetFileNames: 'assets/[name]-[hash][extname]' },
      },
    },
  });
  writeFileSync(join(game, 'ui.css'), '');
  await script(`packages/games/${id}/src/rules.ts`, join(game, 'rules.js'));
  cpSync(join(root, data), join(game, 'content.json'));
  manifest(game, id);
}

console.log(
  `dist-packages: version ${version} of ${[CONTENT_ID, ...Object.keys(GAMES)].join(', ')}`,
);
