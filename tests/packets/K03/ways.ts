// The ways in, pressed as a person presses them. Each address of Better Auth that the tests use stands here once.
import type { Me } from '../../../contracts/protocol/client.ts';
import type { ErrorCode } from '../../../contracts/protocol/errors.ts';
import { APP_URL, type Browser, type Landed } from './browser.ts';
import type { Agreed, Note } from './built.ts';
import type { Passkey } from './passkey.ts';
import type { Account, Provider, WayBack } from './provider.ts';
import { PAPERS, type World } from './world.ts';

const AUTH = '/api/auth';
const AFTER = { callbackURL: '/', newUserCallbackURL: '/welcome', errorCallbackURL: '/sign-in' };

export const yesTo = (papers: readonly Agreed[]): Agreed[] =>
  papers.map(({ document, version }) => ({ document, version }));
export const NOTE: Note = { agreed: yesTo(PAPERS), timeZone: 'Asia/Kolkata' };

let people = 0;
/** An address that no other test uses. */
export const newAddress = (name: string): string => {
  people += 1;
  return `${name}.${people}@lantern.example`;
};
export const accountOf = (email: string, name = 'Meera Nair'): Account => ({
  sub: `sub-of-${email.toLowerCase()}`,
  email,
  name,
});

export const askForLink = (browser: Browser, email: string, note: Partial<Note> = NOTE): Promise<Response> =>
  browser.ask(`${AUTH}/sign-in/magic-link`, { method: 'POST', json: { email, ...AFTER, metadata: note } });

/** Asks for a link and takes it out of the mailbox. */
export const getLink = async (
  world: World,
  browser: Browser,
  email: string,
  note: Partial<Note> = NOTE,
): Promise<string> => {
  const before = world.mailbox.to(email).length;
  const answer = await askForLink(browser, email, note);
  const link = await world.mailbox.link(email, before);
  if (!link) throw new Error(`No link came for ${email}. The answer was ${answer.status} ${await answer.text()}`);
  return link;
};
export const openLink = (browser: Browser, link: string): Promise<Landed> => browser.open(link, { from: 'elsewhere' });

export const comeInByLink = async (world: World, browser: Browser, email: string, note: Note = NOTE): Promise<Landed> =>
  openLink(browser, await getLink(world, browser, email, note));

/** Presses "Continue with Google" or Apple, picks the account there, and gives the way back without taking it. */
export const pressProvider = async (
  browser: Browser,
  provider: Provider,
  account: Account,
  note: Partial<Note> = NOTE,
): Promise<WayBack | undefined> => {
  const json = { provider: provider.name, ...AFTER, additionalData: note };
  const answer = await browser.ask(`${AUTH}/sign-in/social`, { method: 'POST', json });
  if (!answer.ok) return undefined;
  const { url } = (await answer.json()) as { url: string };
  return provider.pick(url, account);
};
export const goBack = (browser: Browser, { address, form }: WayBack): Promise<Landed> =>
  browser.open(address, { from: 'elsewhere', ...(form ? { method: 'POST', form } : {}) });

const jsonOf = async <T>(what: string, answer: Response): Promise<T> => {
  if (!answer.ok) throw new Error(`${what} was answered with ${answer.status} ${await answer.text()}`);
  return (await answer.json()) as T;
};
export const makePasskey = async (browser: Browser, passkey: Passkey): Promise<void> => {
  const options = await browser.ask(`${AUTH}/passkey/generate-register-options`);
  const response = passkey.make(await jsonOf('The start of a passkey', options));
  const json = { response, name: 'This Mac' };
  await jsonOf('A new passkey', await browser.ask(`${AUTH}/passkey/verify-registration`, { method: 'POST', json }));
};
export const usePasskey = async (browser: Browser, passkey: Passkey): Promise<Response> => {
  const options = await browser.ask(`${AUTH}/passkey/generate-authenticate-options`);
  if (!options.ok) return options;
  const response = passkey.use((await options.json()) as { challenge: string });
  return browser.ask(`${AUTH}/passkey/verify-authentication`, { method: 'POST', json: { response } });
};

/** Who the gateway thinks this is. Undefined when it says, in the right way, that nobody is signed in. */
export const me = async (browser: Browser): Promise<Me | undefined> => {
  const answer = await browser.ask('/api/v1/me');
  if (answer.status === 401 && (await faultOf(answer)).code === 'NOT_SIGNED_IN') return undefined;
  return jsonOf('GET /api/v1/me', answer);
};
export const agree = (browser: Browser, agreed: readonly Agreed[], key: string): Promise<Response> => {
  const request = browser.request('/api/v1/me/agreements', { method: 'POST', json: { agreed: yesTo(agreed) } });
  request.headers.set('idempotency-key', key);
  return browser.gateway.fetch(request);
};

export type Fault = { code?: ErrorCode; retryAt?: number };
export const faultOf = async (answer: Response): Promise<Fault> => {
  const text = await answer.clone().text();
  try {
    return (JSON.parse(text) as { error?: Fault }).error ?? {};
  } catch {
    return {};
  }
};

/** The cookie that makes the difference between someone and nobody. */
export const sessionCookie = async (browser: Browser): Promise<{ name: string; value: string }> => {
  const isNeeded = await Promise.all(
    browser.cookies().map(async (cookie) => {
      const answer = await browser.gateway.fetch(
        new Request(`${APP_URL}/api/v1/me`, { headers: { cookie: `${cookie.name}=${cookie.value}` } }),
      );
      return answer.ok ? [cookie] : [];
    }),
  );
  const [found] = isNeeded.flat();
  if (!found) throw new Error('No cookie of this browser signs anyone in');
  return found;
};
