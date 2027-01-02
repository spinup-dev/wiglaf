// CLI-1 (e2e): offline, what was there can be read and messages wait in order. Ten minutes of flight mode in the middle of an answer.
import { expect, test } from '@playwright/test';
import { Desk, isReady, line, TEN_MINUTES } from './page.ts';
import { contactsOf, delta, HOME, KIRAN, LANTERN, SECOND, snapshot } from './people.ts';

const KIRANS_NAME = contactsOf(LANTERN)[0]?.name ?? '';
const done = (desk: Desk): string[] => desk.agent.did.map((act) => (act.input as { text?: string }).text ?? act.what);

test('ten minutes of flight mode during an answer', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  const contacts = page.getByTestId('contacts');
  await desk.until('the page is ready', isReady(page));
  desk.agent.live(delta('Both halls '));
  await expect(page.getByTestId('answer')).toHaveText('Both halls');

  await desk.fly();
  await desk.until('the page says offline', async () => (await line(page).textContent()) === 'offline');
  await desk.pass(TEN_MINUTES);
  // What was there can be read, and the page says from when it is.
  await expect(contacts).toHaveAttribute('data-state', 'offline');
  await expect(contacts).toContainText(KIRANS_NAME);
  await expect(page.getByTestId('from')).toHaveText('This is from 9:12 AM');
  await expect(page.getByTestId('answer')).toHaveText('Both halls');
  // Messages wait, and so does a change that needs no yes.
  for (const text of ['one', 'two']) await page.getByTestId(`say-${text}`).click();
  await page.getByTestId('tasks.set_done').click();
  await page.getByTestId('say-three').click();
  for (const text of ['one', 'two', 'three']) await expect(page.getByTestId(`say-${text}`)).toHaveText('waits');
  await expect(page.getByTestId('state tasks.set_done')).toHaveText('waiting_offline');
  // What needs a connection says so, and doesn't wait.
  for (const button of ['files.share', 'library.remove', 'people.invite', 'yes'])
    await expect(page.getByTestId(button)).toHaveText('Needs a connection');
  await page.getByTestId('files.share').click();
  await expect(page.getByTestId('state files.share')).toHaveText('failed PROVIDER_DOWN');
  expect(await page.evaluate(() => window.harness.seen['files.share'])).not.toContain('waiting_offline');
  await page.getByTestId('yes').click();
  await expect(page.getByTestId('state yes')).toHaveText(/^refused/);

  // Meanwhile the answer was finished, and somebody changed the list.
  desk.agent.writing = snapshot('Both halls are free on March 14.', 'complete');
  desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  await desk.land();
  await desk.until('everything is sent', () => desk.agent.did.length >= 4);
  await desk.until('the page is ready again', isReady(page));
  expect(done(desk)).toEqual(['one', 'two', 'tasks.set_done', 'three']);
  await expect(page.getByTestId('answer')).toHaveText('Both halls are free on March 14.');
  for (const text of ['one', 'two', 'three']) await expect(page.getByTestId(`say-${text}`)).toHaveText('sent');
  await expect(page.getByTestId('state tasks.set_done')).toHaveText('done');
  await expect(page.getByTestId('from')).toHaveCount(0);
  expect(desk.server.faults).toEqual([]);
});

test('a tab that is closed and opened again without a connection', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  await desk.fly();
  await desk.until('the page says offline', async () => (await line(page).textContent()) === 'offline');
  for (const text of ['one', 'two']) await page.getByTestId(`say-${text}`).click();
  await expect(page.getByTestId('say-two')).toHaveText('waits');
  await page.evaluate(() => window.harness.close());
  await desk.pass(TEN_MINUTES);
  expect(await page.evaluate(() => window.harness.open())).toBe('open');
  await expect(page.getByTestId('contacts')).toContainText(KIRANS_NAME);
  await expect(page.getByTestId('from')).toHaveText('This is from 9:12 AM');
  await desk.land();
  await desk.until('both are sent', () => desk.agent.did.length >= 2);
  await desk.pass(TEN_MINUTES);
  expect(done(desk)).toEqual(['one', 'two']);
});

test('a list asks again when an event names the same block, and keeps what it shows meanwhile', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  const asked = () => desk.agent.reads.filter((act) => act.what === 'contacts.find').length;
  const before = asked();
  desk.agent.tell({ type: 'changed', event: 'records.changed', ref: 'item://records/row/1' });
  await desk.pass(SECOND);
  expect(asked()).toBe(before);
  desk.agent.decide = () => ({ kind: 'done', output: contactsOf(LANTERN, 'Kiran Rao') });
  desk.agent.isHolding = true;
  desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: KIRAN });
  await desk.pass(SECOND);
  await expect(page.getByTestId('contacts')).toContainText(KIRANS_NAME);
  desk.agent.release();
  await desk.until('the new name is there', async () =>
    ((await page.getByTestId('contacts').textContent()) ?? '').includes('Kiran Rao'),
  );
  // Once for each event, however many hooks listen.
  expect(asked()).toBe(before + 1);
});

test('each list is asked again once after too many events were missed', async ({ context }) => {
  const desk = new Desk(context);
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  await desk.fly();
  await desk.until('the page says offline', async () => (await line(page).textContent()) === 'offline');
  for (let n = 0; n < 501; n += 1)
    desk.agent.tell({ type: 'changed', event: 'contacts.changed', ref: 'item://contacts/person/other' });
  const before = desk.agent.reads.length;
  await desk.land();
  await desk.until('it was asked again', () => desk.agent.reads.length > before);
  await desk.until('the page is ready again', isReady(page));
  await desk.pass(TEN_MINUTES);
  expect(desk.agent.reads.length - before).toBe(1);
  expect(desk.server.agent(HOME).reads).toEqual([]);
});
