// The two addresses of an invitation that client.ts gives to this packet, as the page /join/:token uses them.
import { expect, test } from 'vitest';
import { Browser } from '../../../../tests/packets/K03/browser.ts';
import { invite, onePersonAt } from '../../../../tests/packets/K03/rows.ts';
import {
  accountOf,
  comeInByLink,
  faultOf,
  goBack,
  me,
  NOTE,
  newAddress,
  pressProvider,
} from '../../../../tests/packets/K03/ways.ts';
import { type World, world } from '../../../../tests/packets/K03/world.ts';

const at = (token: string): string => `/api/v1/invitations/${token}`;
const look = (browser: Browser, token: string): Promise<Response> => browser.ask(at(token));
const say = (browser: Browser, token: string, answer: string, key = 'one press'): Promise<Response> => {
  const request = browser.request(at(token), { method: 'POST', json: { answer } });
  request.headers.set('idempotency-key', key);
  return browser.gateway.fetch(request);
};
const told = async (answer: Response): Promise<unknown> => [answer.status, (await faultOf(answer)).code];
const OVER = [410, 'EXPIRED'];

const comeIn = async (w: World, name: string): Promise<{ browser: Browser; email: string }> => {
  const email = newAddress(name);
  const browser = new Browser(w.gateway);
  await comeInByLink(w, browser, email);
  return { browser, email };
};
const invited = async (w: World, role: 'member' | 'guest') => {
  const host = onePersonAt(w, (await comeIn(w, 'host')).email);
  const person = await comeIn(w, 'kabir');
  return { ...person, ...invite(w, host, person.email, role), host };
};
const placesAt = (w: World, email: string): unknown[] =>
  onePersonAt(w, email).memberships.map((one) => one.workspace_id);

test('anyone with the link sees who invites, and into what', async () => {
  const w = await world();
  const { token, email, host } = await invited(w, 'guest');
  const seen = await look(new Browser(w.gateway), token);
  expect(seen.status).toBe(200);
  const name = w.sql(`SELECT display_name FROM users WHERE id = '${host.id}';`);
  expect(await seen.json()).toEqual({
    ...{ id: expect.any(String), email, role: 'guest', invitedBy: name, workspace: name, channel: 'march-launch' },
  });
  expect(await told(await look(new Browser(w.gateway), 'made-up'))).toEqual(OVER);
});

test('a yes gives the place once, also when it is pressed twice at once and again later', async () => {
  const w = await world();
  const { token, email, browser, workspaceId } = await invited(w, 'member');
  expect(await told(await say(new Browser(w.gateway), token, 'accept'))).toEqual([401, 'NOT_SIGNED_IN']);

  const both = await Promise.all([say(browser, token, 'accept'), say(browser, token, 'accept')]);
  expect(both.map(({ status }) => status)).toEqual([200, 200]);
  expect((await say(browser, token, 'accept')).status).toBe(200);
  expect(placesAt(w, email)).toContain(workspaceId);
  expect(placesAt(w, email)).toHaveLength(2);
  const person = onePersonAt(w, email);
  expect([person.agents.length, person.settings.length]).toEqual([2, 2]);
  // In the new workspace they read as in their own.
  expect(new Set(person.settings.map(({ time_zone }) => time_zone))).toEqual(new Set([NOTE.timeZone]));

  expect(await told(await say(browser, token, 'decline'))).toEqual([422, 'KEY_REUSED']);
  expect(await told(await say(browser, token, 'accept', 'another press'))).toEqual(OVER);
  expect(await told(await look(browser, token))).toEqual(OVER);
});

test('another person can not say yes, and it is still there for the right one', async () => {
  const w = await world();
  const { token, browser } = await invited(w, 'member');
  const other = await comeIn(w, 'other');
  expect(await told(await say(other.browser, token, 'accept'))).toEqual([403, 'NOT_ALLOWED_HERE']);
  expect(placesAt(w, other.email)).toHaveLength(1);
  expect((await say(browser, token, 'accept')).status).toBe(200);
});

test('a no needs nobody to be in, and ends it', async () => {
  const w = await world();
  const { token, browser, email } = await invited(w, 'member');
  const stranger = new Browser(w.gateway);
  expect(await told(await say(stranger, token, 'perhaps'))).toEqual([400, 'BAD_INPUT']);
  expect((await say(stranger, token, 'decline')).status).toBe(200);
  expect(await told(await say(browser, token, 'accept', 'too late'))).toEqual(OVER);
  expect(placesAt(w, email)).toHaveLength(1);
});

test.each(['link', 'google'] as const)(
  'somebody who has an account and comes in by %s from that page is there',
  async (way) => {
    const w = await world();
    const { token: invitation, email, workspaceId } = await invited(w, 'member');
    const browser = new Browser(w.gateway);
    const note = { ...NOTE, invitation };
    if (way === 'link') await comeInByLink(w, browser, email, note);
    else {
      const back = await pressProvider(browser, w.google, accountOf(email), note);
      if (back) await goBack(browser, back);
    }
    expect((await me(browser))?.workspaces.map(({ id }) => id)).toContain(workspaceId);
    expect(placesAt(w, email)).toHaveLength(2);
  },
);
