// CLI-3 (e2e): approvals, sharing, deleting and paying are never shown as done before the server says so. With a five-second delay.
import { expect, type Page, test } from '@playwright/test';
import { DONE, type Fate } from './actor.ts';
import { Desk, isReady, line } from './page.ts';
import { id, SECOND } from './people.ts';

const CARD = id<'approval'>('card-1');
/** A share, a deletion, and an invitation that adds a seat to the bill. */
const ACTS = ['files.share', 'library.remove', 'people.invite'] as const;
const OUTPUT = {
  'files.share': { url: 'https://app.test/f/venues' },
  'library.remove': null,
  'people.invite': {
    id: 'invitation-1',
    email: 'dev@example.test',
    role: 'member',
    invitedBy: 'user-meera',
    expiresAt: 0,
  },
};
const seenOf = (page: Page, name: string): Promise<string[]> =>
  page.evaluate((of) => window.harness.seen[of] ?? [], name);
const ready = async (desk: Desk): Promise<Page> => {
  const page = await desk.tab();
  await desk.until('the page is ready', isReady(page));
  return page;
};
/** The server takes five seconds. Just before they're over, the page still says that it's on its way. */
const pressAndWait = async (desk: Desk, page: Page, name: string): Promise<void> => {
  desk.agent.isHolding = true;
  await page.getByTestId(name).click();
  const state = page.getByTestId(`state ${name}`);
  await expect(state).toHaveText('sending');
  await desk.pass(5 * SECOND - 1);
  await expect(state).toHaveText('sending');
  await desk.pass(1);
  desk.agent.release();
};

for (const command of ACTS) {
  test(`${command} is done when the server says so, and not before`, async ({ context }) => {
    const desk = new Desk(context);
    const page = await ready(desk);
    desk.agent.decide = () => ({ kind: 'done', output: OUTPUT[command] });
    await pressAndWait(desk, page, command);
    await expect(page.getByTestId(`state ${command}`)).toHaveText('done');
    expect(await seenOf(page, command)).toEqual(['idle', 'sending', 'done']);
  });

  test(`${command} that needs a yes shows its card, and never that it is done`, async ({ context }) => {
    const desk = new Desk(context);
    const page = await ready(desk);
    desk.agent.decide = () => ({ kind: 'waiting', approvalId: CARD });
    await pressAndWait(desk, page, command);
    await expect(page.getByTestId(`state ${command}`)).toHaveText(`needs_yes ${CARD}`);
    expect(await seenOf(page, command)).toEqual(['idle', 'sending', 'needs_yes']);
  });

  test(`${command} that is refused was never done`, async ({ context }) => {
    const desk = new Desk(context);
    const page = await ready(desk);
    desk.agent.decide = () => ({ kind: 'failed', error: { code: 'NOT_ALLOWED' } });
    await pressAndWait(desk, page, command);
    await expect(page.getByTestId(`state ${command}`)).toHaveText('failed NOT_ALLOWED');
    expect(await seenOf(page, command)).not.toContain('done');
  });
}

test('a yes is done when the server says so, and not before', async ({ context }) => {
  const desk = new Desk(context);
  const page = await ready(desk);
  await pressAndWait(desk, page, 'yes');
  await expect(page.getByTestId('state yes')).toHaveText('done');
  expect(desk.agent.did.map((act) => act.what)).toEqual(['decide_approval']);
});

test('a yes for a card that was edited meanwhile opens the new one', async ({ context }) => {
  const desk = new Desk(context);
  const page = await ready(desk);
  const fate: Fate = { kind: 'failed', error: { code: 'CONFLICT', replacedBy: id<'approval'>('card-2') } };
  desk.agent.decide = () => fate;
  await pressAndWait(desk, page, 'yes');
  await expect(page.getByTestId('state yes')).toHaveText('refused card-2');
});

test('an act whose answer was lost is not done until the line is back, and is done once', async ({ context }) => {
  const desk = new Desk(context);
  const page = await ready(desk);
  desk.agent.decide = (act) => (act.what === 'files.share' ? 'lost after' : DONE);
  await page.getByTestId('files.share').click();
  await desk.until('the server has done it', () => desk.agent.did.length > 0);
  await desk.fly();
  await desk.until('the page says offline', async () => (await line(page).textContent()) === 'offline');
  await desk.pass(5 * SECOND);
  expect(await seenOf(page, 'files.share')).not.toContain('done');
  await desk.land();
  await desk.until('the answer is there', async () => (await seenOf(page, 'files.share')).includes('done'));
  expect(desk.agent.did).toHaveLength(1);
  expect(desk.server.faults).toEqual([]);
});
