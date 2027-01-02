// CLI-2 (security), in a real browser: after signing out nothing of the person is left in its databases, storages, caches or cookies, or on the page.
import { expect, type Page, test } from '@playwright/test';
import { Desk, isReady, keptIn, line, TEN_MINUTES } from './page.ts';
import { contactsOf, HOME, KIRAN, LANTERN, MARK, MINUTE, OTHER_MARK } from './people.ts';

const KIRANS_NAME = contactsOf(LANTERN)[0]?.name ?? '';
const leftOf = (text: string): string[] =>
  [MARK, OTHER_MARK, 'user-meera', LANTERN, HOME].filter((w) => text.includes(w));
const isOnPage = async (page: Page): Promise<string[]> => leftOf(await page.locator('body').innerText());
const inUse = async (desk: Desk): Promise<Page> => {
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  await desk.until('something is kept', async () => (await keptIn(page)).includes(KIRANS_NAME));
  return page;
};

test('signing out with a connection leaves nothing', async ({ context }) => {
  const desk = new Desk(context);
  const page = await inUse(desk);
  await page.evaluate(() => window.harness.signOut());
  await desk.pass(TEN_MINUTES);
  expect(leftOf(await keptIn(page))).toEqual([]);
  expect(await isOnPage(page)).toEqual([]);
  expect(desk.server.me).toBeNull();
});

test('signing out without one leaves nothing either, also of what was waiting', async ({ context }) => {
  const desk = new Desk(context);
  const page = await inUse(desk);
  await desk.fly();
  await desk.until('the page says offline', async () => (await line(page).textContent()) === 'offline');
  await page.getByTestId('say-one').click();
  await page.evaluate(() => window.harness.signOut().catch(() => undefined));
  await desk.pass(MINUTE);
  expect(leftOf(await keptIn(page))).toEqual([]);
  expect(await isOnPage(page)).toEqual([]);
  await desk.land();
  await desk.pass(TEN_MINUTES);
  expect(desk.agent.did).toEqual([]);
});

test('a second tab keeps nothing and shows nothing once the first has signed out', async ({ context }) => {
  const desk = new Desk(context);
  const first = await inUse(desk);
  const second = await inUse(desk);
  await first.evaluate(() => window.harness.signOut());
  // The session has ended, so the actor ends the lines that are still open.
  desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  desk.server.cut(4401);
  await desk.pass(MINUTE);
  await desk.until('the second tab shows nothing', async () => (await isOnPage(second)).length === 0);
  await desk.pass(TEN_MINUTES);
  expect(leftOf(await keptIn(first))).toEqual([]);
});

test('switching to another workspace leaves nothing of the first', async ({ context }) => {
  const desk = new Desk(context);
  const page = await inUse(desk);
  await page.evaluate((ws) => window.harness.switchTo(ws), HOME);
  await desk.until('the second workspace is there', async () =>
    ((await page.getByTestId('contacts').textContent()) ?? '').includes(OTHER_MARK),
  );
  await expect(page.getByTestId('contacts')).not.toContainText(KIRANS_NAME);
  expect(await keptIn(page)).not.toContain(KIRANS_NAME);
  desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  await desk.pass(TEN_MINUTES);
  await expect(page.getByTestId('contacts')).not.toContainText(KIRANS_NAME);
  expect(await keptIn(page)).not.toContain(KIRANS_NAME);
});
