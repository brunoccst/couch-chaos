import { networkInterfaces } from 'node:os';
import { localAddresses } from './addresses.ts';
import { findPackages, loadNewest, type Downloaded } from './packages.ts';
import { loadPrompts, promptProblem } from './prompts.ts';
import { scriptHost, type ScriptHost, type Start } from './script-host.ts';
import { startServer, type GameServer } from './server.ts';

/** A fixed port keeps firewall rules and saved seats valid between runs. */
export const PREFERRED_PORTS = [8321, 8322, 8323, 8324, 8325, 0];

const ADDRESS_CHECK_MS = 3000;

export interface Folders {
  /** The packages that came with the app. */
  builtIn: string;
  /** Where downloaded packages are kept, and the key they are signed with. */
  downloaded?: Downloaded;
  /** Where the host's own files are. */
  data?: string;
}

export type Game = GameServer<ScriptHost> & {
  /** The version of the pages being served. A screen is loaded again only if it changes. */
  pagesVersion: number;
  promptProblem?: string;
};

/** Serves the newest packages that work. */
export async function openGame(
  folders: Folders,
  ports: readonly number[],
  start: Start = {},
): Promise<Game> {
  const candidates = findPackages(folders.builtIn, folders.downloaded);
  // Loading is tried without a server first, so that a broken download is found and set aside.
  const loaded = loadNewest(candidates, (next) => {
    scriptHost(next.scripts)({ port: 0, send: () => {}, close: () => {} }).stop?.();
    return next;
  });
  const started = await startServer({
    pages: loaded.pages,
    ports,
    createHost: scriptHost(loaded.scripts, start),
  });
  const server = { ...started, pagesVersion: loaded.pagesVersion };

  const builtIn = loaded.content['bad-answers'];
  if (!folders.data || builtIn === undefined) return server;
  const { json, problem } = loadPrompts(folders.data, builtIn);
  const result = json === undefined ? null : server.host.useContent(json);
  const error = result && 'error' in result ? promptProblem(folders.data, result.error) : problem;
  return { ...server, ...(error && { promptProblem: error }) };
}

/** Starts the server and keeps it up to date about network changes. */
export async function startGame(folders: Folders, start: Start = {}): Promise<Game> {
  const server = await openGame(folders, PREFERRED_PORTS, start);
  const refresh = () => server.host.setAddresses(localAddresses(networkInterfaces()));
  refresh();
  const timer = setInterval(refresh, ADDRESS_CHECK_MS);
  return {
    ...server,
    close() {
      clearInterval(timer);
      return server.close();
    },
  };
}
