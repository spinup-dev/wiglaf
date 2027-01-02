// A browser, as far as coming in needs one: it keeps cookies by the rules browsers have, follows the way a sign-in leads, and
// says where a request came from. Nothing here leaves the process: the requests go straight to the gateway's fetch().
import type { Gateway } from './built.ts';

export const APP_URL = 'https://wiglaf.example';

type Cookie = { value: string; sameSite: string; path: string; isHttpOnly: boolean; isSecure: boolean; endsAt: number };
/** Who made the browser go there: our own page, or another site, a mail or an app. */
type From = 'here' | 'elsewhere';
type Ask = { method?: 'GET' | 'POST'; json?: unknown; form?: Record<string, string>; from?: From };
export type Landed = { status: number; url: string; response: Response };

const attributesOf = (line: string): Map<string, string> =>
  new Map(
    line
      .split(';')
      .slice(1)
      .map((part) => {
        const [name = '', ...rest] = part.trim().split('=');
        return [name.toLowerCase(), rest.join('=')];
      }),
  );

const endOf = (attributes: Map<string, string>): number => {
  const maxAge = attributes.get('max-age');
  if (maxAge !== undefined) return Date.now() + Number(maxAge) * 1000;
  const expires = attributes.get('expires');
  return expires === undefined ? Number.POSITIVE_INFINITY : Date.parse(expires);
};

/** Undefined for a cookie that a browser throws away: for another domain, or with a name that promises more than it keeps. */
const readCookie = (line: string, host: string): [string, Cookie] | undefined => {
  const [pair = ''] = line.split(';');
  const at = pair.indexOf('=');
  const name = pair.slice(0, at).trim();
  const attributes = attributesOf(line);
  const domain = attributes.get('domain')?.replace(/^\./, '').toLowerCase();
  const isSecure = attributes.has('secure');
  const sameSite = attributes.get('samesite')?.toLowerCase() ?? 'lax';
  const path = attributes.get('path') || '/';
  if (domain && domain !== host) return undefined;
  if (!isSecure && (/^__(Secure|Host)-/.test(name) || sameSite === 'none')) return undefined;
  if (name.startsWith('__Host-') && (domain || path !== '/')) return undefined;
  const isHttpOnly = attributes.has('httponly');
  return [name, { value: pair.slice(at + 1).trim(), sameSite, path, isHttpOnly, isSecure, endsAt: endOf(attributes) }];
};

let lastNetwork = 0;
/** One from the three blocks that are kept for examples. Each browser has its own, unless a test says otherwise. */
export const newNetwork = (): string => {
  lastNetwork += 1;
  const block = ['192.0.2', '198.51.100', '203.0.113'][Math.floor(lastNetwork / 250)];
  if (!block) throw new Error('This test file used up all example networks');
  return `${block}.${(lastNetwork % 250) + 1}`;
};

const MOST_HOPS = 6;

export class Browser {
  #cookies = new Map<string, Cookie>();
  gateway: Gateway;
  network: string;
  language: string;

  constructor(gateway: Gateway, o: { network?: string; language?: string } = {}) {
    this.gateway = gateway;
    this.network = o.network ?? newNetwork();
    this.language = o.language ?? 'en-US,en;q=0.9';
  }

  /** The same device at this moment, such as a second tab that answers on its own, or a copy that somebody stole. */
  copy(): Browser {
    const other = new Browser(this.gateway, { network: this.network, language: this.language });
    other.#cookies = new Map(this.#cookies);
    return other;
  }

  cookies(): readonly ({ name: string } & Cookie)[] {
    return [...this.#cookies].map(([name, cookie]) => ({ name, ...cookie })).filter((c) => c.endsAt > Date.now());
  }

  /** The request that this browser would send. Sessions.caller() takes one too. */
  request(address: string, { method = 'GET', json, form, from = 'here' }: Ask = {}): Request {
    const url = new URL(address, APP_URL);
    if (url.origin !== APP_URL) throw new Error(`This browser only asks ${APP_URL}, and was sent to ${url.origin}`);
    const headers = this.#headers(url, method, from);
    if (json !== undefined) headers.set('content-type', 'application/json');
    if (form) headers.set('content-type', 'application/x-www-form-urlencoded');
    const body = json !== undefined ? JSON.stringify(json) : form && new URLSearchParams(form).toString();
    return new Request(url, { method, headers, redirect: 'manual', ...(body === undefined ? {} : { body }) });
  }

  async ask(address: string, ask: Ask = {}): Promise<Response> {
    const request = this.request(address, ask);
    const response = await this.gateway.fetch(request);
    for (const line of response.headers.getSetCookie()) this.#keep(line);
    return response;
  }

  /** Opens an address as a page and goes where it leads, up to the first page of the app itself. */
  async open(address: string, ask: Ask = {}): Promise<Landed> {
    let url = new URL(address, APP_URL);
    let next = ask;
    for (let hop = 0; hop < MOST_HOPS; hop += 1) {
      const response = await this.ask(url.href, next);
      const to = response.headers.get('location');
      if (response.status < 300 || response.status >= 400 || !to)
        return { status: response.status, url: url.href, response };
      url = new URL(to, url);
      if (url.origin !== APP_URL || !url.pathname.startsWith('/api/'))
        return { status: response.status, url: url.href, response };
      // A browser turns a form into a plain look at the next page, unless it's told to send the form again.
      next = response.status >= 307 ? next : { from: next.from ?? 'here' };
    }
    throw new Error(`${address} still leads on after ${MOST_HOPS} steps, now to ${url.href}`);
  }

  #keep(line: string): void {
    const read = readCookie(line, new URL(APP_URL).hostname);
    if (!read) return;
    if (read[1].endsAt <= Date.now() || read[1].value === '') this.#cookies.delete(read[0]);
    else this.#cookies.set(...read);
  }

  /** Another site's form brings only the cookies that allow it. Another site's link, or one in a mail, brings all but the strict ones. */
  #sent(url: URL, method: string, from: From): string {
    const allowed = from === 'here' ? ['strict', 'lax', 'none'] : method === 'GET' ? ['lax', 'none'] : ['none'];
    return this.cookies()
      .filter((c) => allowed.includes(c.sameSite) && `${url.pathname}/`.startsWith(c.path.replace(/\/?$/, '/')))
      .map((c) => `${c.name}=${c.value}`)
      .join('; ');
  }

  #headers(url: URL, method: string, from: From): Headers {
    const headers = new Headers({
      accept: '*/*',
      'accept-language': this.language,
      host: url.host,
      'sec-fetch-site': from === 'here' ? 'same-origin' : 'cross-site',
      'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36',
      'x-forwarded-for': this.network,
      'x-forwarded-host': url.host,
      'x-forwarded-proto': 'https',
    });
    if (method !== 'GET') headers.set('origin', from === 'here' ? APP_URL : 'https://elsewhere.example');
    const cookie = this.#sent(url, method, from);
    if (cookie) headers.set('cookie', cookie);
    return headers;
  }
}
