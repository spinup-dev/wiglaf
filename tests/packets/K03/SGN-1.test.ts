// SGN-1: Signing up makes everything at once, and once.
// Section 5.1 says what "everything" is: the person, a workspace of their own, their place in it as owner, their agent, the five
// helpers, the time zone and language of their browser, and the Free plan. Before it, the yes to the terms.
import { expect, test } from 'vitest';
import type { UserId } from '../../../contracts/protocol/ids.ts';
import plans from '../../../packages/billing/plans.json' with { type: 'json' };
import { APP_URL, Browser } from './browser.ts';
import { Passkey } from './passkey.ts';
import { countAll, invite, onePersonAt, type Person, peopleAt, refuse } from './rows.ts';
import {
  accountOf,
  comeInByLink,
  getLink,
  goBack,
  makePasskey,
  me,
  NOTE,
  newAddress,
  openLink,
  pressProvider,
  usePasskey,
} from './ways.ts';
import { type World, world } from './world.ts';

const WAYS = ['link', 'google', 'apple'] as const;
type Way = (typeof WAYS)[number];
const comeIn = async (w: World, browser: Browser, email: string, way: Way): Promise<void> => {
  if (way === 'link') await comeInByLink(w, browser, email);
  else {
    const back = await pressProvider(browser, w[way], accountOf(email));
    if (!back) throw new Error(`"Continue with ${way}" was refused`);
    await goBack(browser, back);
  }
};

/** One of each, and nothing twice. */
const expectOneOfEach = (person: Person): void => {
  const [workspace] = person.workspaces;
  const at = { workspace_id: workspace?.id };
  expect(person.workspaces).toHaveLength(1);
  expect(person.memberships).toEqual([expect.objectContaining({ ...at, role: 'owner' })]);
  expect(person.agents).toEqual([expect.objectContaining(at)]);
  expect(person.settings).toEqual([expect.objectContaining(at)]);
  expect(person.helpers.map(({ name, trade }) => [name, trade])).toEqual([
    ...[
      ['Desk', 'people'],
      ['Fixer', 'code'],
      ['Ledger', 'numbers'],
      ['Quill', 'writing'],
      ['Scout', 'web'],
    ],
  ]);
  expect(person.agreements).toHaveLength(2);
};

test.each(WAYS)('a new person who comes in by %s has one of everything, and is in', async (way) => {
  const w = await world();
  const browser = new Browser(w.gateway(), { language: 'hi-IN,hi;q=0.9,en;q=0.8' });
  const email = newAddress('meera');
  await comeIn(w, browser, email, way);

  const person = onePersonAt(w, email);
  expectOneOfEach(person);
  expect(person.settings[0]).toMatchObject({ language: 'hi', time_zone: 'Asia/Kolkata' });
  const [workspace] = person.workspaces;
  expect(await me(browser)).toMatchObject({
    ...{ id: person.id, email, language: 'hi', mustAgree: [] },
    workspaces: [{ id: workspace?.id, type: 'personal', role: 'owner' }],
  });
});

test('the workspace begins with the limits of the Free plan', async () => {
  const w = await world();
  const email = newAddress('meera');
  await comeInByLink(w, new Browser(w.gateway()), email);
  const free = plans.plans.find(({ plan }) => plan === 'free');
  expect(onePersonAt(w, email).workspaces[0]).toMatchObject({
    ...{ type: 'personal', plan: 'free' },
    ...{ month_cap_usd: free?.monthUsd, day_cap_usd: free?.dayUsd, task_cap_usd: free?.taskUsd },
    monthly_private_messages: free?.privateMessages,
    monthly_computer_ms: free?.computerMs,
    monthly_browser_ms: free?.browserMs,
    ...{ storage_bytes: free?.storageBytes, made_apps: free?.madeApps },
  });
});

test('two tabs that finish the same link in the same moment make one of each', async () => {
  const w = await world();
  for (let round = 0; round < 6; round += 1) {
    const browser = new Browser(w.gateway());
    const email = newAddress('tabs');
    const link = await getLink(w, browser, email);
    await Promise.all([openLink(browser, link), openLink(browser, link)]);
    expectOneOfEach(onePersonAt(w, email));
    expect(await me(browser), 'the browser with the two tabs is in').toMatchObject({ email });
  }
});

test('two links for one new address, opened in the same moment, make one of each', async () => {
  const w = await world();
  for (let round = 0; round < 6; round += 1) {
    const browser = new Browser(w.gateway());
    const email = newAddress('links');
    const links = [await getLink(w, browser, email), await getLink(w, browser, email)];
    await Promise.all(links.map((link) => openLink(browser, link)));
    expectOneOfEach(onePersonAt(w, email));
    expect(await me(browser), 'the browser with the two links is in').toMatchObject({ email });
  }
});

const MADE = ['users', 'agreements', 'workspaces', 'memberships', 'agents', 'helpers', 'user_settings'];
test.each(
  MADE.flatMap((table) => [
    { table, way: 'link' as const },
    { table, way: 'google' as const },
  ]),
)(
  'when $table can not be written, coming in by $way leaves none of it, and works afterwards',
  async ({ table, way }) => {
    const w = await world();
    const browser = new Browser(w.gateway());
    const email = newAddress('unlucky');
    const before = countAll(w);
    const again = refuse(w, table, table === 'helpers' ? 4 : 0);
    try {
      // How it says so is the builder's own. What counts is what's left, and that nobody is in.
      await comeIn(w, browser, email, way).catch(() => undefined);
    } finally {
      again();
    }
    expect(countAll(w)).toEqual(before);
    expect(await me(browser)).toBeUndefined();

    await comeIn(w, browser, email, way);
    expectOneOfEach(onePersonAt(w, email));
    expect(await me(browser)).toMatchObject({ email });
  },
);

test('coming back makes nothing more, by any way and with any capital letters', async () => {
  const w = await world();
  const email = newAddress('back');
  const first = new Browser(w.gateway());
  await comeInByLink(w, first, email);
  const passkey = new Passkey(APP_URL);
  await makePasskey(first, passkey);
  const { id, workspaces, agents } = onePersonAt(w, email);

  const typed = email.toUpperCase();
  const ways: [string, (browser: Browser) => Promise<unknown>][] = [
    ['a link', (browser) => comeInByLink(w, browser, typed)],
    ['Google', (browser) => comeIn(w, browser, typed, 'google')],
    ['Apple', (browser) => comeIn(w, browser, typed, 'apple')],
    ['the passkey', (browser) => usePasskey(browser, passkey)],
  ];
  for (const [name, way] of ways) {
    const browser = new Browser(w.gateway());
    await way(browser);
    expect(await me(browser), name).toMatchObject({ id, email });
    const person = onePersonAt(w, email);
    expectOneOfEach(person);
    expect([person.id, person.workspaces, person.agents], name).toEqual([id, workspaces, agents]);
  }
});

test('welcome(), asked again and twice at once, gives what the first one made', async () => {
  const w = await world();
  const email = newAddress('again');
  const gateway = w.gateway();
  await comeInByLink(w, new Browser(gateway), email);
  const person = onePersonAt(w, email);
  const answers = await Promise.all([1, 2].map(() => gateway.welcome(person.id as UserId, NOTE.timeZone, 'en')));
  const same = { ok: true, value: { ws: person.workspaces[0]?.id, agent: person.agents[0]?.id } };
  expect(answers).toEqual([same, same]);
  expectOneOfEach(onePersonAt(w, email));
});

test.each(['member', 'guest'] as const)(
  'an invited %s gets a place there, and no workspace of their own',
  async (role) => {
    const w = await world();
    const host = newAddress('host');
    await comeInByLink(w, new Browser(w.gateway()), host);
    const email = newAddress('kabir');
    const { token, workspaceId } = invite(w, onePersonAt(w, host), email, role);
    const browser = new Browser(w.gateway());
    const link = await getLink(w, browser, email, { ...NOTE, invitation: token });
    await Promise.all([openLink(browser, link), openLink(browser, link)]);

    const person = onePersonAt(w, email);
    const there = expect.objectContaining({ workspace_id: workspaceId });
    expect(person.workspaces).toEqual([]);
    expect(person.memberships).toEqual([expect.objectContaining({ workspace_id: workspaceId, role })]);
    expect(person.settings).toEqual([there]);
    // A guest has no chat of their own, only the channel they were asked into.
    expect(person.agents).toEqual(role === 'guest' ? [] : [there]);
    expect((await me(browser))?.workspaces).toEqual([expect.objectContaining({ id: workspaceId, role })]);
    expect(peopleAt(w, host)).toHaveLength(1);
  },
);
