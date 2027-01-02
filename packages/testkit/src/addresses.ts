/** Ranges of IPv4 that lead back into our own network or nowhere, as [first address, how many bits are fixed]. */
const INSIDE: readonly (readonly [string, number])[] = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
];
const numberOf = (ip: string): number => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
const isInsideIpv4 = (ip: string): boolean =>
  INSIDE.some(([first, bits]) => {
    const size = 2 ** (32 - bits);
    return Math.floor(numberOf(ip) / size) === Math.floor(numberOf(first) / size);
  });

/** An IPv4 address at the end of an IPv6 one: mapped (::ffff:), or behind a NAT64 gateway (64:ff9b::). URL writes its two halves in hex. */
const ipv4In = (host: string): string | undefined => {
  const [, high, low] = /^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host) ?? [];
  if (high === undefined || low === undefined) return undefined;
  const [a, b] = [Number.parseInt(high, 16), Number.parseInt(low, 16)];
  return [a >> 8, a & 255, b >> 8, b & 255].join('.');
};
const isInsideIpv6 = (host: string): boolean => {
  const ipv4 = ipv4In(host);
  return ipv4 === undefined ? /^(::1?$|f[cd]|fe[89ab]|ff|2002:)/.test(host) : isInsideIpv4(ipv4);
};
const isInsideName = (host: string): boolean => !host.includes('.') || /\.(localhost|local|internal)$/.test(host);

/** NET-1, without asking any name server: a name counts as inside when its ending says so. */
export const isInside = ({ hostname }: URL): boolean => {
  const host = hostname.replace(/\.$/, '');
  if (host.startsWith('[')) return isInsideIpv6(host.slice(1, -1));
  return /^\d+(\.\d+){3}$/.test(host) ? isInsideIpv4(host) : isInsideName(host);
};
