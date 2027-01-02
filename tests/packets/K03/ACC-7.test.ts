// ACC-7: A session can be ended from another one. The ended one's cookie and token are refused within 10 seconds.
import { expect, test } from 'vitest';
import type { DeviceId, UserId, WorkspaceId } from '../../../contracts/protocol/ids.ts';
import { APP_URL, Browser } from './browser.ts';
import type { Gateway } from './built.ts';
import { onePersonAt, peopleAt } from './rows.ts';
import { comeInByLink, faultOf, newAddress, sessionCookie } from './ways.ts';
import { SECOND, type World, wait, world } from './world.ts';

type Signed = { browser: Browser; sessionId: DeviceId; token: string };

/** Signs in on one more device. Its session is the one that wasn't there before. */
const signIn = async (w: World, gateway: Gateway, email: string): Promise<Signed> => {
  const before = (peopleAt(w, email)[0]?.sessions ?? []).map(({ id }) => id);
  const browser = new Browser(gateway);
  await comeInByLink(w, browser, email);
  const added = onePersonAt(w, email).sessions.filter(({ id }) => !before.includes(id));
  expect(added, 'one sign-in, one session').toHaveLength(1);
  return { browser, sessionId: added[0]?.id as DeviceId, token: (await sessionCookie(browser)).value };
};

const withToken = (path: string, token: string): Request =>
  new Request(`${APP_URL}${path}`, { headers: { authorization: `Bearer ${token}`, 'x-forwarded-for': '192.0.2.254' } });

/** How the gateway answers the cookie and the token of one session, over HTTP and to the rest of the program. */
const answersTo = async ({ browser, token }: Signed, ws: WorkspaceId): Promise<Record<string, string>> => {
  const { gateway } = browser;
  const http = async (answer: Response) => (answer.ok ? 'in' : `${answer.status} ${(await faultOf(answer)).code}`);
  const inside = async (request: Request) => {
    const caller = await gateway.caller(request, ws);
    return caller.ok ? 'in' : caller.error.code;
  };
  return {
    'cookie, GET /me': await http(await browser.ask('/api/v1/me')),
    'token, GET /me': await http(await gateway.fetch(withToken('/api/v1/me', token))),
    'cookie, caller()': await inside(browser.request('/api/v1/me')),
    'token, caller()': await inside(withToken('/api/v1/me', token)),
  };
};
const IN = { 'cookie, GET /me': 'in', 'token, GET /me': 'in', 'cookie, caller()': 'in', 'token, caller()': 'in' };
const OUT = {
  ...{ 'cookie, GET /me': '401 NOT_SIGNED_IN', 'token, GET /me': '401 NOT_SIGNED_IN' },
  ...{ 'cookie, caller()': 'NOT_SIGNED_IN', 'token, caller()': 'NOT_SIGNED_IN' },
};

/** One person on a laptop and a phone, whose requests reach two different machines. Both were busy a moment ago. */
const twoDevices = async (w: World) => {
  const email = newAddress('meera');
  const laptop = await signIn(w, w.gateway(), email);
  const phone = await signIn(w, w.gateway(), email);
  const person = onePersonAt(w, email);
  const ws = person.workspaces[0]?.id as WorkspaceId;
  expect(await answersTo(laptop, ws)).toEqual(IN);
  expect(await answersTo(phone, ws)).toEqual(IN);
  return { laptop, phone, ws, userId: person.id as UserId };
};

test('a session that is ended from another one is refused within 10 seconds, and the other goes on', async () => {
  const w = await world();
  const { laptop, phone, ws, userId } = await twoDevices(w);
  await laptop.browser.gateway.end(userId, phone.sessionId);
  wait(10 * SECOND);
  expect(await answersTo(phone, ws)).toEqual(OUT);
  expect(await answersTo(laptop, ws)).toEqual(IN);
});

test('ending all of a person’s sessions ends each of them, and nobody else’s', async () => {
  const w = await world();
  const { laptop, phone, ws, userId } = await twoDevices(w);
  const dev = await twoDevices(w);
  await laptop.browser.gateway.end(userId, 'all');
  wait(10 * SECOND);
  expect(await answersTo(phone, ws)).toEqual(OUT);
  expect(await answersTo(laptop, ws)).toEqual(OUT);
  expect(await answersTo(dev.phone, dev.ws)).toEqual(IN);
});

test('nobody ends the session of someone else, also with its exact id', async () => {
  const w = await world();
  const meera = await twoDevices(w);
  const dev = await twoDevices(w);
  // Whether it throws or does nothing is the builder's own.
  await meera.laptop.browser.gateway.end(meera.userId, dev.phone.sessionId).catch(() => undefined);
  wait(10 * SECOND);
  expect(await answersTo(dev.phone, dev.ws)).toEqual(IN);
});

test('the session is a cookie that only goes over https and that no script can read', async () => {
  const w = await world();
  const { laptop } = await twoDevices(w);
  const { name } = await sessionCookie(laptop.browser);
  expect(laptop.browser.cookies().find((cookie) => cookie.name === name)).toMatchObject({
    isSecure: true,
    isHttpOnly: true,
  });
});
