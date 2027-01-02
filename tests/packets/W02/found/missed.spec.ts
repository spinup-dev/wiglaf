// Faults that a person meets on a screen, in a real browser. Each fails until it's mended, and the comment over it names the rule.
import { expect, type Page, test } from '@playwright/test';
import type { WorkspaceId } from '../../../../packages/protocol/src/index.ts';
import { Desk, keptIn } from '../page.ts';
import { HOME, KABIR, KIRAN, LANTERN, MARK, SECOND } from '../people.ts';
import { visitOf } from './visit.ts';

const isIn = (page: Page, ws: WorkspaceId) => async (): Promise<boolean> => {
  const here = await page.evaluate(() => window.visit.here());
  return here?.workspaceId === ws && here.line === 'online';
};
const goTo = (page: Page, ws: WorkspaceId) => page.evaluate((to) => window.visit.switchTo(to), ws);

// INV-10 and SGN-4: what belongs to one workspace never reaches another. The client is in the second one before the page of the first has gone.
test('what an editor saves as it closes does not go to the workspace that opens', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'editor');
  await goTo(page, HOME);
  await desk.until('the second workspace is open', isIn(page, HOME));
  await desk.pass(5 * SECOND);
  expect(JSON.stringify(desk.server.agent(HOME).did)).not.toContain(`plans of ${LANTERN}`);
});

test('a press that a page of the first workspace makes late does not go to the second', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'press');
  await page.evaluate(() => void Object.assign(window, { pressOld: window.pressLate }));
  await goTo(page, HOME);
  await desk.until('the second workspace is open', isIn(page, HOME));
  await page.evaluate(() => void window.pressOld({ taskId: 'of Lantern', done: true }));
  await desk.pass(5 * SECOND);
  expect(desk.server.agent(HOME).did).toEqual([]);
});

// CLI-1: messages wait. queue.test.ts: "What may not happen is that it's gone and nobody said so". Who would hear send() refuse is gone too.
test('words that waited are not gone without a word after a switch without a connection', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'composer');
  const said = async (): Promise<string> => (await page.getByTestId('refused').textContent()) ?? '';
  await desk.fly();
  await desk.until('it is offline', async () => (await page.evaluate(() => window.visit.here()?.line)) === 'offline');
  await page.getByTestId('say').click();
  await expect(page.getByTestId('refused')).toHaveText('waits');
  await goTo(page, HOME);
  await desk.pass(SECOND);
  const told = [await said()];
  await desk.land();
  await desk.until('the second workspace is open', isIn(page, HOME));
  told.push(await said());
  await goTo(page, LANTERN);
  await desk.until('the first one is open again', isIn(page, LANTERN));
  await desk.pass(5 * SECOND);
  told.push(await said());
  expect({ wasTold: told.some(Boolean), arrived: desk.agent.did.length }).not.toEqual({ wasTold: false, arrived: 0 });
});

// CLI-2: the session ends everywhere within 10 seconds (ACC-7). Until then the other tab writes what it reads, and then both are closed.
test('a second tab writes nothing back after the first has signed out', async ({ context }) => {
  const desk = new Desk(context);
  const first = await visitOf(desk, 'names');
  const second = await visitOf(desk, 'names');
  await first.evaluate(() => window.visit.signOut());
  desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  await desk.pass(5 * SECOND);
  await second.close();
  expect(await keptIn(first)).not.toContain(MARK);
});

// CLI-2.test.ts, "takes nothing over when someone else is signed in the next time", for what signing out empties beside the database.
test('the next person finds no picture of the one before in the caches', async ({ context }) => {
  const desk = new Desk(context);
  const page = await visitOf(desk, 'names');
  await page.evaluate(async (name) => (await caches.open('pictures')).put('/kiran.png', new Response(name)), MARK);
  await page.evaluate(() => window.visit.close());
  // The session ended elsewhere, and Kabir came in through the link in his mail.
  desk.server.me = KABIR;
  expect(await page.evaluate(() => window.visit.open('names'))).toBe('open');
  await desk.pass(5 * SECOND);
  expect(await keptIn(page)).not.toContain(MARK);
});
