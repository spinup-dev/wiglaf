// SGN-2: No account without a yes to the terms. Without it nothing is made, and a new version asks each person once.
import { expect, test } from 'vitest';
import { Browser } from './browser.ts';
import type { Note } from './built.ts';
import type { Provider } from './provider.ts';
import { countAll, onePersonAt } from './rows.ts';
import {
  accountOf,
  agree,
  askForLink,
  comeInByLink,
  goBack,
  me,
  NOTE,
  newAddress,
  openLink,
  pressProvider,
  yesTo,
} from './ways.ts';
import { NEW_TERMS, PAPERS, type World, world } from './world.ts';

const { timeZone } = NOTE;
const WITHOUT: [string, Partial<Note>][] = [
  ['nothing said about the papers', { timeZone }],
  ['no paper agreed to', { timeZone, agreed: [] }],
  ['a yes to the terms only', { timeZone, agreed: yesTo([PAPERS[0]]) }],
  ['a yes to the privacy page only', { timeZone, agreed: yesTo([PAPERS[1]]) }],
];

/** Goes as far as the gateway lets them. It may stop them at the start or at the end. */
const tryByLink = async (w: World, browser: Browser, email: string, note: Partial<Note>): Promise<void> => {
  const answer = await askForLink(browser, email, note);
  const link = answer.ok ? await w.mailbox.link(email, 0, 1000) : undefined;
  if (link) await openLink(browser, link);
};
const tryBy = async (provider: Provider, browser: Browser, email: string, note: Partial<Note>): Promise<void> => {
  const back = await pressProvider(browser, provider, accountOf(email), note);
  if (back) await goBack(browser, back);
};

test.each(WITHOUT)('with %s nothing is made, by any way in', async (_, note) => {
  const w = await world();
  const ways = {
    link: (browser: Browser, email: string) => tryByLink(w, browser, email, note),
    google: (browser: Browser, email: string) => tryBy(w.google, browser, email, note),
    apple: (browser: Browser, email: string) => tryBy(w.apple, browser, email, note),
  };
  for (const [name, way] of Object.entries(ways)) {
    const before = countAll(w);
    const browser = new Browser(w.gateway());
    await way(browser, newAddress('silent'));
    expect(countAll(w), name).toEqual(before);
    expect(await me(browser), name).toBeUndefined();
  }
});

test('the yes is kept with its version', async () => {
  const w = await world();
  const email = newAddress('meera');
  await comeInByLink(w, new Browser(w.gateway()), email);
  expect(onePersonAt(w, email).agreements).toEqual([
    { document: 'privacy', version: '2027-01-01' },
    { document: 'terms', version: '2027-01-01' },
  ]);
});

test('a new version asks each person once', async () => {
  const w = await world();
  const [meera, dev] = [newAddress('meera'), newAddress('dev')];
  const [laptop, phone, devs] = [new Browser(w.gateway()), new Browser(w.gateway()), new Browser(w.gateway())];
  await comeInByLink(w, laptop, meera);
  await comeInByLink(w, phone, meera);
  await comeInByLink(w, devs, dev);
  const due = async (browser: Browser) => (await me(browser))?.mustAgree;
  expect(await due(laptop)).toEqual([]);

  const next = w.gateway(NEW_TERMS);
  for (const browser of [laptop, phone, devs]) browser.gateway = next;
  // Only the paper that changed.
  expect(await due(laptop)).toEqual([NEW_TERMS[0]]);
  expect(await due(devs)).toEqual([NEW_TERMS[0]]);

  const yes = [NEW_TERMS[0]];
  const answers = await Promise.all([agree(laptop, yes, 'one press'), agree(laptop, yes, 'one press')]);
  expect(answers.map((answer) => answer.ok)).toEqual([true, true]);
  expect((await agree(phone, yes, 'the other device')).ok).toBe(true);

  expect(await due(laptop)).toEqual([]);
  expect(await due(phone), 'the same person on another device').toEqual([]);
  expect(await due(devs), 'another person').toEqual([NEW_TERMS[0]]);
  const back = new Browser(next);
  await comeInByLink(w, back, meera, { ...NOTE, agreed: yesTo(NEW_TERMS) });
  expect(await due(back), 'after coming in again').toEqual([]);
  // What they said yes to before stays written down.
  expect(onePersonAt(w, meera).agreements).toEqual([
    { document: 'privacy', version: '2027-01-01' },
    { document: 'terms', version: '2027-01-01' },
    { document: 'terms', version: '2027-03-01' },
  ]);
});

test('a yes from nobody is no yes', async () => {
  const w = await world();
  const before = countAll(w);
  expect((await agree(new Browser(w.gateway()), PAPERS, 'nobody')).status).toBe(401);
  expect(countAll(w)).toEqual(before);
});
