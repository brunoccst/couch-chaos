import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { localAddresses } from './addresses.ts';

const ipv4 = (address: string, internal = false) =>
  [{ family: 'IPv4', address, internal }] as NetworkInterfaceInfo[];

describe('localAddresses', () => {
  it('puts the home network first and virtual adapters last', () => {
    expect(
      localAddresses({
        'vEthernet (WSL)': ipv4('172.28.96.1'),
        'Loopback Pseudo-Interface 1': ipv4('127.0.0.1', true),
        Ethernet: ipv4('10.0.0.5'),
        'Wi-Fi': ipv4('192.168.1.20'),
        'Ethernet 2': ipv4('169.254.3.3'),
        'VirtualBox Host-Only Network': ipv4('192.168.56.1'),
      }),
    ).toEqual(['192.168.1.20', '10.0.0.5', '172.28.96.1', '192.168.56.1']);
  });
});
