import type { NetworkInterfaceInfo } from 'node:os';
import { rankAddresses } from '@couch-chaos/host-runtime';

/** The host's IPv4 addresses that a phone might use, most likely first. */
export function localAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  return rankAddresses(
    Object.entries(interfaces).flatMap(([name, infos = []]) =>
      infos
        .filter((info) => info.family === 'IPv4' && !info.internal)
        .map((info) => ({ name, address: info.address })),
    ),
  );
}
