// What was tried with React in a real browser, and held. Everything runs in its strict mode.
import { expect, type Page, test } from '@playwright/test';
import { DONE } from '../actor.ts';
import { Desk, isReady, keptIn } from '../page.ts';
import { contactsOf, delta, HOME, KIRAN, LANTERN, MARK, MINUTE, SECOND } from '../people.ts';
import { visitOf } from './visit.ts';

const ofPerson = { type: 'changed', event: 'contacts.changed', ref: KIRAN } as const;
const drawnIn = async (page: Page, run: () => Promise<void>): Promise<number> => {
  const before = await page.evaluate(() => window.visit.counts.drawn);
  await run();
  return (await page.evaluate(() => window.visit.counts.drawn)) - before;
};

test('200 parts with the same read ask once, and are drawn twice for each event', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'nothing');
  const before = desk.agent.reads.length;
  await page.evaluate(() => window.visit.show('many'));
  await desk.pass(SECOND);
  await expect(page.getByTestId('names 199')).toHaveText(/^ready Kiran/);
  expect(desk.agent.reads).toHaveLength(before + 1);
  const forOne = await drawnIn(page, async () => {
    desk.agent.tell(ofPerson);
    await desk.pass(5 * SECOND);
  });
  // Loading and ready, and strict mode draws each of them double.
  expect(forOne).toBeLessThanOrEqual(200 * 2 * 2);
  const forOther = await drawnIn(page, async () => {
    for (let n = 0; n < 50; n += 1)
      desk.agent.tell({ type: 'changed', event: 'records.changed', ref: 'item://records/row/1' });
    desk.agent.live(delta('a word'));
    await desk.pass(5 * SECOND);
  });
  expect(forOther).toBe(0);
});

test('a part that comes and goes 100 times asks nothing again, until something changed', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'names');
  const before = desk.agent.reads.length;
  for (let n = 0; n < 200; n += 1) await page.evaluate((i) => window.visit.show(i % 2 ? 'names' : 'nothing'), n);
  await desk.pass(SECOND);
  expect(desk.agent.reads).toHaveLength(before);
  await page.evaluate(() => window.visit.show('nothing'));
  desk.agent.tell(ofPerson);
  await desk.pass(SECOND);
  expect(desk.agent.reads).toHaveLength(before);
  await page.evaluate(() => window.visit.show('names'));
  await desk.pass(SECOND);
  expect(desk.agent.reads).toHaveLength(before + 1);
});

test('a command that is pressed after its part has gone is done once, and breaks nothing', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'press');
  const faults: string[] = [];
  page.on('pageerror', (error) => faults.push(error.message));
  page.on('console', (message) => faults.push(message.text()));
  await page.evaluate(() => window.visit.show('nothing'));
  expect(await page.evaluate(() => window.pressLate({ taskId: 'task-1', done: true }))).toMatchObject({ kind: 'done' });
  expect(desk.agent.did).toHaveLength(1);
  expect(faults).toEqual([]);
});

test('a listener that throws takes nothing from the others', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'breaks');
  const faults: string[] = [];
  page.on('pageerror', (error) => faults.push(error.message));
  for (let n = 0; n < 3; n += 1) desk.agent.live(delta(`${n}`));
  await desk.pass(SECOND);
  expect(await page.evaluate(() => window.visit.counts)).toMatchObject({ thrown: 3, shown: 3 });
  expect(faults).toEqual(['a broken part', 'a broken part', 'a broken part']);
});

test('nothing is left on the page or the device after signing out while an answer streams', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  desk.agent.live(delta(`${MARK} is free`));
  await expect(page.getByTestId('answer')).toHaveText(`${MARK} is free`);
  desk.agent.isHolding = true;
  await page.getByTestId('say-one').click();
  await page.evaluate(() => window.harness.signOut());
  desk.agent.live(delta(` on ${MARK} day`));
  desk.agent.release();
  await desk.pass(5 * MINUTE);
  expect(await page.locator('body').innerText()).not.toContain(MARK);
  expect(await keptIn(page)).not.toContain(MARK);
  expect((await page.context().cookies()).map(({ name }) => name)).toEqual([]);
});

test('no list stays in the memory of the page after signing out', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  const name = contactsOf(LANTERN)[0]?.name ?? '';
  expect(await memoryOf(page)).toContain(name);
  await page.evaluate(() => window.harness.signOut());
  await desk.pass(5 * MINUTE);
  expect(await memoryOf(page)).not.toContain(name);
});
/** Every text that the page still holds, after the browser has thrown away what nobody reaches. */
const memoryOf = async (page: Page): Promise<string> => {
  const inside = await page.context().newCDPSession(page);
  const pieces: string[] = [];
  inside.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => pieces.push(chunk));
  await inside.send('HeapProfiler.collectGarbage');
  await inside.send('HeapProfiler.takeHeapSnapshot');
  await inside.detach();
  return pieces.join('');
};

test('an act that leaves is never seen as done while the line breaks under it', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  desk.agent.isHolding = true;
  for (const act of ['files.share', 'library.remove', 'yes']) await page.getByTestId(act).click();
  await desk.fly();
  await desk.pass(5 * SECOND);
  await desk.pass(5 * MINUTE);
  desk.agent.isHolding = false;
  desk.agent.decide = (act) => (act.what === 'contacts.find' ? { kind: 'done', output: contactsOf(LANTERN) } : DONE);
  await desk.land();
  await desk.until('the page is ready again', isReady(page));
  await desk.pass(MINUTE);
  expect(desk.agent.did).toEqual([]);
  expect(desk.server.agent(HOME).did).toEqual([]);
  const seen = await page.evaluate(() => window.harness.seen);
  for (const act of ['files.share', 'library.remove', 'yes']) expect(seen[act]).not.toContain('done');
  await expect(page.getByTestId('state files.share')).toHaveText('failed UNCLEAR_OUTCOME');
});
