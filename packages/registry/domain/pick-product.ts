import type { ProductDefinition } from '../../protocol/src/index.ts';

/** Stands for the setting APP_DOMAIN in a product's hosts, written as in deploy/single/Caddyfile. A test server has another domain. */
const DOMAIN = '{$APP_DOMAIN}';

export interface Address {
  /** What the browser sent, such as 'sales.example.com:8443'. */
  readonly host: string;
  /** The setting APP_DOMAIN. */
  readonly appDomain: string;
}

/** Names of hosts ignore case, and the port and a last dot say nothing about which product it is. */
const plain = (host: string): string => host.toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');

/** The product that answers on this address. Nothing for an address that no product names: a wrong one never falls back to another product. */
export const pickProduct = (
  products: readonly ProductDefinition[],
  { host, appDomain }: Address,
): ProductDefinition | undefined => {
  const asked = plain(host);
  return products.find(({ hosts }) => hosts.some((own) => plain(own.replace(DOMAIN, appDomain)) === asked));
};
