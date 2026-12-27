import type { NetworkInterfaceInfo } from 'node:os';

/** Adapters of virtual machines, containers and VPNs, which phones usually cannot reach. */
const VIRTUAL =
  /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|vboxnet|docker|^br-|^veth|^virbr|^utun|^tun|^tap|vpn|tailscale|zerotier|wireguard|^wg\d|loopback/i;

function rank(name: string, address: string): number {
  if (VIRTUAL.test(name)) return 4;
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;
  return 3;
}

/** The host's IPv4 addresses that a phone might use, most likely first. */
export function localAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  return Object.entries(interfaces)
    .flatMap(([name, infos = []]) =>
      infos
        // 169.254.x.x means the adapter got no address from the network.
        .filter((info) => info.family === 'IPv4' && !info.internal)
        .filter((info) => !info.address.startsWith('169.254.'))
        .map((info) => ({ address: info.address, rank: rank(name, info.address) })),
    )
    .sort((a, b) => a.rank - b.rank)
    .map((entry) => entry.address);
}
