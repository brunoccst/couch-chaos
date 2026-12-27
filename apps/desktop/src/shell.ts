import { networkInterfaces } from 'node:os';
import { localAddresses } from './addresses.ts';
import { loadPrompts } from './prompts.ts';
import { startServer, type GameServer } from './server.ts';

/** A fixed port keeps firewall rules and saved seats valid between runs. */
export const PREFERRED_PORTS = [8321, 8322, 8323, 8324, 8325, 0];

const ADDRESS_CHECK_MS = 3000;

/** Starts the server and keeps it up to date about network changes. */
export async function startGame(
  webRoot: string,
  dataFolder?: string,
): Promise<GameServer & { promptProblem?: string }> {
  const { prompts, problem } = dataFolder ? loadPrompts(dataFolder) : {};
  const server = await startServer({
    webRoot,
    ports: PREFERRED_PORTS,
    ...(prompts && { prompts }),
  });
  const refresh = () => server.host.setAddresses(localAddresses(networkInterfaces()));
  refresh();
  const timer = setInterval(refresh, ADDRESS_CHECK_MS);
  return {
    ...server,
    ...(problem && { promptProblem: problem }),
    close() {
      clearInterval(timer);
      return server.close();
    },
  };
}
