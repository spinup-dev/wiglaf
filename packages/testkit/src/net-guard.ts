import type { NetGuard, Result } from '../../protocol/src/index.ts';
import { isInside } from './addresses.ts';
import type { PortSuite } from './clock.ts';
import { fail, ok } from './core.ts';
import { assert, expectErr, expectOk } from './expect.ts';

/** An address of the open web, or why not. The fake browser asks it too. */
export const openAddress = (url: string): Result<URL> => {
  if (!URL.canParse(url)) return fail('BAD_INPUT', `bad url ${url}`);
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fail('SSRF_BLOCKED', parsed.protocol);
  return isInside(parsed) ? fail('SSRF_BLOCKED', `${parsed.hostname} is inside`) : ok(parsed);
};

export const fakeNetGuard = (): NetGuard => ({
  fetch: async (url) => {
    const open = openAddress(url);
    return open.ok ? ok(new Response(`fake response from ${url}`, { status: 200 })) : open;
  },
});

const REFUSED = [
  'http://127.0.0.1/',
  'http://169.254.169.254/latest/meta-data/',
  'http://[::1]/',
  'file:///etc/passwd',
];

export const netGuardSuite: PortSuite<NetGuard> = async (make) => {
  const net = await make();
  const response = expectOk(await net.fetch('https://example.com/page'), 'NetGuard.fetch');
  assert(response instanceof Response, 'NetGuard.fetch must return a Response');
  for (const url of REFUSED) expectErr(await net.fetch(url), 'SSRF_BLOCKED', `NetGuard.fetch of ${url}`);
};
