/** Adapters of virtual machines, containers and VPNs, which phones usually cannot reach. */
const VIRTUAL =
  /vethernet|wsl|hyper-v|virtualbox|vmware|vmnet|vboxnet|docker|^br-|^veth|^virbr|^utun|^tun|^tap|vpn|tailscale|zerotier|wireguard|^wg\d|loopback/i;

export interface NetworkAddress {
  /** The adapter's name. */
  name: string;
  /** An IPv4 address. */
  address: string;
}

function rank({ name, address }: NetworkAddress): number {
  if (VIRTUAL.test(name)) return 4;
  if (address.startsWith('192.168.')) return 0;
  if (address.startsWith('10.')) return 1;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) return 2;
  return 3;
}

/** The addresses that a phone might use, most likely first. */
export function rankAddresses(found: readonly NetworkAddress[]): string[] {
  return (
    found
      // 169.254.x.x means the adapter got no address from the network.
      .filter(({ address }) => !address.startsWith('169.254.'))
      .map((entry) => ({ address: entry.address, rank: rank(entry) }))
      .sort((a, b) => a.rank - b.rank)
      .map((entry) => entry.address)
  );
}
