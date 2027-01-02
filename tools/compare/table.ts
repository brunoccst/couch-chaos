/** The comparison of all games in docs/games/README.md, made from what each says of itself. */
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { FILTERS, type About, type Filter } from '../../packages/core/src/index.ts';
import { GAMES } from '../build-packages/games.ts';
import { PROPOSALS } from './proposals.ts';

const START = '<!-- compare:start (made by `npm run compare`, do not edit by hand) -->';
const END = '<!-- compare:end -->';

const HEADINGS: Record<Filter, string> = {
  drawing: 'Drawing',
  writing: 'Writing',
  talking: 'Talking',
  bluffing: 'Bluffing',
  memory: 'Memory',
  friends: 'Knowing friends',
  'no-typing': 'No typing',
  teamwork: 'Teamwork',
  'quick-fingers': 'Quick fingers',
};

type Row = About & { name: string };

const table = (head: string[], rows: string[][]): string =>
  [head, head.map(() => '---'), ...rows].map((cells) => `| ${cells.join(' | ')} |`).join('\n');

export async function games(root: string): Promise<Row[]> {
  return Promise.all(
    Object.values(GAMES).map(async (game) => {
      const file = join(root, game.folder, 'about.ts');
      const { about } = (await import(/* @vite-ignore */ file)) as { about: About };
      return { ...about, name: game.names['en']! };
    }),
  );
}

async function comparison(root: string): Promise<string> {
  const built = await games(root);
  const proposed = PROPOSALS.map((game) => ({
    ...game,
    name: `${game.name} (${game.state === 'approved' ? 'not built yet' : 'idea'})`,
  }));
  const all: Row[] = [...built, ...proposed];
  return [
    table(
      ['Game', 'Intent', 'Goal', 'Rules in short', 'Main mechanic', 'Points', 'Sides'],
      all.map((g) => [g.name, g.intent, g.goal, g.rules, g.mechanic, g.points, g.sides]),
    ),
    'What players do in each. The ticks are the words of the filter in **Choose a game**.',
    table(
      ['Game', ...FILTERS.map((filter) => HEADINGS[filter]), 'Longest, in minutes'],
      all.map((g) => [
        g.name,
        ...FILTERS.map((filter) => (g.filters.includes(filter) ? '✓' : '')),
        String(g.minutes),
      ]),
    ),
    'Minutes are for five players at the standard length, without the introduction, if every timer runs out. For games that are not built they are estimates.',
  ].join('\n\n');
}

/** The page with its table made again. */
export async function withTable(root: string, path: string, page: string): Promise<string> {
  const from = page.indexOf(START);
  const to = page.indexOf(END);
  if (from < 0 || to < from) throw new Error(`${path} has lost the marks around the table`);
  const made = `${page.slice(0, from)}${START}\n\n${await comparison(root)}\n\n${page.slice(to)}`;
  return format(made, { ...(await resolveConfig(path)), filepath: path });
}
