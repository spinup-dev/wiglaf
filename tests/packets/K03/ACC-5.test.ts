// ACC-5: Sign-in links work once, for 10 minutes, on the device that asked.
import { expect, test } from 'vitest';
import { Browser } from './browser.ts';
import { countAll, onePersonAt } from './rows.ts';
import { askForLink, comeInByLink, getLink, me, newAddress, openLink } from './ways.ts';
import { MINUTE, SECOND, type World, wait, world } from './world.ts';

const KINDS = ['a new', 'a known'] as const;
/** An address that nobody has, or one of a person who was here before. */
const address = async (w: World, kind: (typeof KINDS)[number]): Promise<string> => {
  const email = newAddress('link');
  if (kind === 'a known') await comeInByLink(w, new Browser(w.gateway()), email);
  return email;
};

test.each(KINDS)('a link for %s address works for the whole 10 minutes', async (kind) => {
  const w = await world();
  const browser = new Browser(w.gateway());
  const email = await address(w, kind);
  const link = await getLink(w, browser, email);
  wait(10 * MINUTE - SECOND);
  await openLink(browser, link);
  expect(await me(browser)).toMatchObject({ email });
});

test.each(KINDS)('a link for %s address is over after 10 minutes', async (kind) => {
  const w = await world();
  const browser = new Browser(w.gateway());
  const link = await getLink(w, browser, await address(w, kind));
  const before = countAll(w);
  wait(10 * MINUTE + SECOND);
  await openLink(browser, link);
  expect(await me(browser)).toBeUndefined();
  expect(countAll(w)).toEqual(before);
});

test.each(KINDS)('a link for %s address works once, also on the same device', async (kind) => {
  const w = await world();
  const browser = new Browser(w.gateway());
  const email = await address(w, kind);
  const link = await getLink(w, browser, email);
  const before = browser.copy();
  await openLink(browser, link);
  expect(await me(browser), 'the first use').toMatchObject({ email });

  const after = countAll(w);
  await openLink(before, link);
  expect(await me(before), 'the second use').toBeUndefined();
  expect(countAll(w)).toEqual(after);
});

test('a link that is opened many times in the same moment lets in once', async () => {
  const w = await world();
  const browser = new Browser(w.gateway());
  const email = await address(w, 'a known');
  const link = await getLink(w, browser, email);
  const had = onePersonAt(w, email).sessions.length;
  const tabs = Array.from({ length: 8 }, () => browser.copy());
  await Promise.all(tabs.map((tab) => openLink(tab, link)));
  const isIn = await Promise.all(tabs.map(async (tab) => (await me(tab)) !== undefined));
  expect(isIn.filter(Boolean)).toHaveLength(1);
  expect(onePersonAt(w, email).sessions).toHaveLength(had + 1);
});

test.each(KINDS)('a link for %s address lets in no other browser', async (kind) => {
  const w = await world();
  const asker = new Browser(w.gateway());
  const link = await getLink(w, asker, await address(w, kind));
  const before = countAll(w);
  // Behind the same network, and with the same name in its headers. It's another device all the same.
  const other = new Browser(w.gateway(), { network: asker.network });
  await openLink(other, link);
  expect(await me(other)).toBeUndefined();
  expect(countAll(w)).toEqual(before);
});

test('a browser that asked for a link of its own can not open another one’s', async () => {
  const w = await world();
  const [asker, other] = [new Browser(w.gateway()), new Browser(w.gateway())];
  const email = await address(w, 'a known');
  const link = await getLink(w, asker, email);
  // It asked too, for its own address and then even for the same one.
  await getLink(w, other, newAddress('other'));
  await askForLink(other, email);
  const before = countAll(w);
  await openLink(other, link);
  expect(await me(other)).toBeUndefined();
  expect(countAll(w)).toEqual(before);
});
