import { networkInterfaces } from 'node:os';
import { localAddresses } from './addresses.ts';
import { startServer, type GameServer } from './server.ts';

/** A fixed port keeps firewall rules and saved seats valid between runs. */
export const PREFERRED_PORTS = [8321, 8322, 8323, 8324, 8325, 0];

const ADDRESS_CHECK_MS = 3000;

/** Starts the server and keeps it up to date about network changes. */
export async function startGame(webRoot: string): Promise<GameServer> {
  const server = await startServer({ webRoot, ports: PREFERRED_PORTS });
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
