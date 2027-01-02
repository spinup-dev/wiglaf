// What the tests of the packet leave to the builder: what the database keeps, and who can't make the gateway do anything.

import { expect, test } from 'vitest';
import type { WorkspaceId } from '../../../../contracts/protocol/ids.ts';
import { APP_URL, Browser } from '../../../../tests/packets/K03/browser.ts';
import { countAll, invite, onePersonAt } from '../../../../tests/packets/K03/rows.ts';
import {
  accountOf,
  askForLink,
  comeInByLink,
  getLink,
  goBack,
  me,
  NOTE,
  newAddress,
  openLink,
  pressProvider,
  sessionCookie,
  yesTo,
} from '../../../../tests/packets/K03/ways.ts';
import { HOUR, NEW_TERMS, type World, wait, world } from '../../../../tests/packets/K03/world.ts';

const KEPT = ['auth_sessions', 'auth_accounts', 'auth_passkeys', 'auth_verifications'];
const kept = (w: World): string =>
  KEPT.map((table) => w.sql(`SELECT COALESCE(json_agg(t), '[]') FROM ${table} t;`)).join('\n');

test('a link, an invitation and a session are in the database only as hashes, and nothing of Google’s is', async () => {
  const w = await world();
  const host = newAddress('host');
  await comeInByLink(w, new Browser(w.gateway), host);
  const email = newAddress('kept');
  const { token: invitation } = invite(w, onePersonAt(w, host), email, 'member');
  const browser = new Browser(w.gateway);
  const link = await getLink(w, browser, email, { ...NOTE, invitation });
  const token = new URL(link).searchParams.get('token') ?? 'no token';
  const secrets = browser.cookies().map(({ value }) => value);
  const whileItWaits = kept(w);
  for (const secret of [token, invitation, ...secrets]) expect(whileItWaits).not.toContain(secret);

  await openLink(browser, link);
  const session = decodeURIComponent((await sessionCookie(browser)).value).split('.')[0] ?? 'no session';
  expect(session.length).toBeGreaterThan(20);
  expect(kept(w)).not.toContain(session);

  const other = newAddress('google');
  const back = await pressProvider(new Browser(w.gateway), w.google, accountOf(other));
  expect(back).toBeDefined();
  const tokens = `SELECT count(*) FROM auth_accounts WHERE num_nonnulls(access_token, refresh_token, id_token) > 0;`;
  expect(w.sql(tokens)).toBe('0');
});

test.each([
  ['https://elsewhere.example/'],
  ['//elsewhere.example/'],
  ['/\\elsewhere.example/'],
  ['javascript:alert(1)'],
  [`${APP_URL}.elsewhere.example/`],
  [`${APP_URL}@elsewhere.example/`],
])('nobody is led to %s', async (away) => {
  const w = await world();
  const email = newAddress('away');
  for (const field of ['callbackURL', 'newUserCallbackURL', 'errorCallbackURL']) {
    const json = { email, metadata: NOTE, [field]: away };
    const answer = await new Browser(w.gateway).ask('/api/auth/sign-in/magic-link', { method: 'POST', json });
    expect(answer.ok, `a link with ${field}`).toBe(false);
    const press = { provider: 'google', additionalData: NOTE, [field]: away };
    const social = await new Browser(w.gateway).ask('/api/auth/sign-in/social', { method: 'POST', json: press });
    expect(social.ok, `Google with ${field}`).toBe(false);
  }
  expect(w.mailbox.to(email)).toEqual([]);

  // Somebody may also change the link that they got.
  const browser = new Browser(w.gateway);
  const link = new URL(await getLink(w, browser, email));
  link.searchParams.set('newUserCallbackURL', away);
  const landed = await openLink(browser, link.href);
  expect(new URL(landed.url).origin).toBe(APP_URL);
  expect(await me(browser)).toBeUndefined();
});

test('a form that another site sends does nothing', async () => {
  const w = await world();
  const browser = new Browser(w.gateway);
  const email = newAddress('form');
  await comeInByLink(w, browser, email);
  const before = countAll(w);
  const strange = newAddress('strange');
  const sends: [string, unknown][] = [
    ['/api/auth/sign-in/magic-link', { email: strange, metadata: NOTE }],
    ['/api/auth/sign-in/social', { provider: 'google', additionalData: NOTE }],
    ['/api/auth/passkey/verify-authentication', { response: {} }],
    ['/api/auth/sign-out', {}],
    ['/api/v1/me/agreements', { agreed: NOTE.agreed }],
  ];
  for (const [address, json] of sends) {
    const answer = await browser.copy().ask(address, { method: 'POST', json, from: 'elsewhere' });
    expect(answer.status, address).toBe(403);
  }
  expect(countAll(w)).toEqual(before);
  expect(w.mailbox.to(strange)).toEqual([]);
  expect(await me(browser)).toMatchObject({ email });
});

test('Google’s way back works only in the browser that left, and once', async () => {
  const w = await world();
  const email = newAddress('back');
  const browser = new Browser(w.gateway);
  const back = await pressProvider(browser, w.google, accountOf(email));
  if (!back) throw new Error('"Continue with Google" was refused');
  const before = countAll(w);
  const other = new Browser(w.gateway);
  await goBack(other, back);
  expect([await me(other), countAll(w)]).toEqual([undefined, before]);

  const copy = browser.copy();
  await goBack(browser, back);
  expect(await me(browser)).toMatchObject({ email });
  await goBack(copy, back);
  expect(await me(copy)).toBeUndefined();
});

test('an address that Google has not confirmed gets no account, and opens nobody’s', async () => {
  const w = await world();
  const known = newAddress('known');
  await comeInByLink(w, new Browser(w.gateway), known);
  const before = countAll(w);
  const sign = JSON.stringify;
  for (const email of [known, newAddress('new')]) {
    const browser = new Browser(w.gateway);
    const back = await pressProvider(browser, w.google, accountOf(email));
    // The fake always says yes, so its word is turned round on the way into the token.
    JSON.stringify = ((value: unknown) =>
      sign(
        value && typeof value === 'object' && 'iss' in value && 'email' in value
          ? { ...value, email_verified: false }
          : value,
      )) as typeof sign;
    try {
      if (back) await goBack(browser, back);
    } finally {
      JSON.stringify = sign;
    }
    expect(await me(browser), email).toBeUndefined();
  }
  expect(countAll(w)).toEqual(before);
});

test('signing out ends the session, also for a copy of its cookie', async () => {
  const w = await world();
  const browser = new Browser(w.gateway);
  await comeInByLink(w, browser, newAddress('out'));
  const copy = browser.copy();
  expect((await browser.ask('/api/auth/sign-out', { method: 'POST', json: {} })).ok).toBe(true);
  expect([await me(browser), await me(copy)]).toEqual([undefined, undefined]);
});

test('what Better Auth has beside our ways in is shut', async () => {
  const w = await world();
  const browser = new Browser(w.gateway);
  await comeInByLink(w, browser, newAddress('shut'));
  const posts = [
    'sign-up/email',
    'sign-in/email',
    'update-user',
    'change-email',
    'delete-user',
    'link-social',
    'unlink-account',
  ];
  for (const path of posts) {
    const answer = await browser.ask(`/api/auth/${path}`, { method: 'POST', json: {} });
    expect(answer.status, path).toBe(404);
  }
  for (const path of ['get-session', 'list-sessions', 'error', 'ok'])
    expect((await browser.ask(`/api/auth/${path}`)).status, path).toBe(404);
});

test('forty asks in the same moment for one address send ten links', async () => {
  const w = await world();
  const email = newAddress('crowd');
  const answers = await Promise.all(Array.from({ length: 40 }, () => askForLink(new Browser(w.gateway), email)));
  expect(answers.filter(({ status }) => status === 200)).toHaveLength(10);
  expect(answers.filter(({ status }) => status === 429)).toHaveLength(30);
  expect(w.mailbox.to(email)).toHaveLength(10);
});

test.each(['Asia/Calcutta', 'America/Argentina/Buenos_Aires', 'Europe/Kyiv', 'Mars/Base'])(
  'a browser in %s can sign up',
  async (timeZone) => {
    const w = await world();
    const email = newAddress('zone');
    await comeInByLink(w, new Browser(w.gateway), email, { ...NOTE, timeZone });
    const [settings] = onePersonAt(w, email).settings;
    expect(settings?.time_zone).toBe(timeZone.startsWith('Mars') ? 'UTC' : timeZone);
  },
);

test('an invitation opens nothing for another address, and is still there for the right one', async () => {
  const w = await world();
  const host = newAddress('host');
  await comeInByLink(w, new Browser(w.gateway), host);
  const email = newAddress('right');
  const { token: invitation, workspaceId } = invite(w, onePersonAt(w, host), email, 'member');
  const wrong = newAddress('wrong');
  await comeInByLink(w, new Browser(w.gateway), wrong, { ...NOTE, invitation });
  const person = onePersonAt(w, wrong);
  expect(person.memberships).toEqual([
    expect.objectContaining({ workspace_id: person.workspaces[0]?.id, role: 'owner' }),
  ]);

  await comeInByLink(w, new Browser(w.gateway), email, { ...NOTE, invitation });
  expect(onePersonAt(w, email).memberships).toEqual([expect.objectContaining({ workspace_id: workspaceId })]);
});

test.each(['link', 'google'] as const)(
  'a yes beside the button counts for somebody who comes back by %s',
  async (way) => {
    const w = await world();
    const email = newAddress('returns');
    await comeInByLink(w, new Browser(w.gateway), email);
    const comeBack = async (agreed: typeof NOTE.agreed): Promise<unknown> => {
      const browser = new Browser(w.start(NEW_TERMS));
      const note = { ...NOTE, agreed };
      if (way === 'link') await comeInByLink(w, browser, email, note);
      else {
        const back = await pressProvider(browser, w.google, accountOf(email), note);
        if (back) await goBack(browser, back);
      }
      return (await me(browser))?.mustAgree;
    };
    expect(await comeBack([])).toEqual([NEW_TERMS[0]]);
    expect(await comeBack(yesTo(NEW_TERMS))).toEqual([]);
  },
);

test('caller() says the same of a workspace that is not theirs, is not there, or has no right id', async () => {
  const w = await world();
  const [email, other] = [newAddress('caller'), newAddress('other')];
  const browser = new Browser(w.gateway);
  await comeInByLink(w, browser, email);
  await comeInByLink(w, new Browser(w.gateway), other);
  const own = onePersonAt(w, email).workspaces[0]?.id;
  const ask = (ws?: string) => w.gateway.caller(browser.request('/api/v1/me'), ws as WorkspaceId | undefined);
  const theirs = onePersonAt(w, other).workspaces[0]?.id;
  for (const ws of [theirs, '01940000-0000-7000-8000-000000000999', 'lantern', '', "' OR 1=1"])
    expect(await ask(ws), ws).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
  const caller = { ok: true, value: { workspaceId: own, role: 'owner', via: 'web' } };
  expect(await ask(own)).toMatchObject(caller);
  expect(await ask(), 'with no workspace, the one they have been in the longest').toMatchObject(caller);
});

// The last one: the clock goes on by weeks here.
test('a session lasts while it is used, and ends 30 days after that', async () => {
  const w = await world();
  const browser = new Browser(w.gateway);
  const email = newAddress('weeks');
  await comeInByLink(w, browser, email);
  for (const _ of [1, 2, 3]) {
    wait(20 * 24 * HOUR);
    expect(await me(browser)).toMatchObject({ email });
  }
  wait(31 * 24 * HOUR);
  expect(await me(browser)).toBeUndefined();
});
