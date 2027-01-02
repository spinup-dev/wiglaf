// SGN-4: switching workspaces leaves nothing of the first on the screen: during an answer, with the side panel open, and with the
// browser's back button. Each frame after the press is read, so a page that fades out, or shows an old answer once, is found.
import type { Page } from '@playwright/test';
import type { MessageId, TurnId } from '../../../contracts/protocol/ids.ts';
import { type App, atRest, BAR, expect, TASK, TODAY, test, WINDOW } from './app.ts';
import { FIRST, given, SECOND, twoWorlds } from './worlds.ts';

const openFirst = async (app: App, path: string): Promise<Page> => {
  const { first, second } = twoWorlds();
  const page = await app.open({
    path,
    given: { ...given({}, first), with: { others: [second], me: { language: 'en' } } },
  });
  await expect(page.locator('[data-part="account"]')).toContainText(FIRST.name);
  const said = await page.evaluate(() => window.see.words());
  expect(said.filter((word) => FIRST.words.test(word)).length, 'the first workspace is on the screen').toBeGreaterThan(
    3,
  );
  return page;
};
/** The menu under the person's name. Gives the place to press for the other workspace. */
const wayToSecond = async (page: Page) => {
  await page.locator('[data-part="account"]').press('Enter');
  const item = page
    .getByRole('menuitem', { name: SECOND.name })
    .or(page.getByRole('menuitemradio', { name: SECOND.name }));
  const between = page.getByRole('menuitem', { name: /switch workspace/i });
  await expect(item.or(between).first()).toBeVisible();
  if (!(await item.isVisible())) await between.press('Enter');
  await expect(item).toBeVisible();
  return item;
};
/** Nothing of the first was there in any frame since the press, and the second is. */
const expectOnlySecond = async (page: Page): Promise<void> => {
  await expect(page.locator('[data-part="account"]')).toContainText(SECOND.name);
  await page.waitForTimeout(600);
  const { frames, seen } = await page.evaluate(() => window.see.wordsSeen());
  expect(frames, 'the frames were looked at').toBeGreaterThan(5);
  expect(seen, 'of the first workspace, in a frame after the press').toEqual([]);
  const now = await page.evaluate(() => window.see.words());
  expect(now.filter((word) => FIRST.words.test(word))).toEqual([]);
  expect(
    now.some((word) => word !== SECOND.name && SECOND.words.test(word)),
    'the second workspace is there',
  ).toBe(true);
};
const watch = (page: Page): Promise<void> =>
  page.evaluate((words) => window.see.wordsAfterPress(words), FIRST.words.source);

const say = (page: Page, delta: string, n: number): Promise<void> =>
  page.evaluate(
    ([text, turn, message]) => {
      const client = window.fakes?.client;
      if (!client) throw new Error('not built: W01. The app put no client in window.fakes');
      client.emit({ type: 'token_delta', turnId: turn, messageId: message, delta: text });
    },
    [delta, `turn_${n}` as TurnId, `message_${n}` as MessageId] as const,
  );

test('SGN-4: during an answer', async ({ app }) => {
  const page = await openFirst(app, TODAY);
  await say(page, 'Lantern has room ', 1);
  await expect(page.locator('[data-part="said"]')).toContainText('Lantern has room');
  const item = await wayToSecond(page);
  await watch(page);
  // A piece in every millisecond until the press, so some have come and aren't drawn yet.
  await page.evaluate(() => {
    const more = setInterval(() => {
      window.fakes?.client?.emit({
        type: 'token_delta',
        turnId: 'turn_1' as never,
        messageId: 'message_1' as never,
        delta: 'for 80 in the Lantern hall ',
      });
    }, 1);
    window.addEventListener('click', () => clearInterval(more), { capture: true, once: true });
  });
  await item.click();
  await expectOnlySecond(page);
  await say(page, 'Harbour is full', 2);
  const said = page.locator('[data-part="said"]');
  await expect(said).toContainText('Harbour is full');
  await expect(said).not.toContainText(FIRST.words);
});

test('SGN-4: with the side panel open, and only the keyboard', async ({ app }) => {
  const page = await openFirst(app, TASK);
  await page.locator('main [data-part="row"]').first().press('Enter');
  await expect(page.locator('[data-move="side"]')).toBeVisible();
  await expect(page.locator('[data-move="side"]')).toContainText(FIRST.words);
  const item = await wayToSecond(page);
  await watch(page);
  await item.press('Enter');
  await expectOnlySecond(page);
  await expect(page.locator('[data-move="side"]')).toHaveCount(0);
});

test('SGN-4: with the browser’s back button', async ({ app }) => {
  const page = await openFirst(app, TODAY);
  await page.locator(WINDOW).first().click();
  await expect(page).toHaveURL(TASK);
  await expect(page.locator('main h1')).toHaveText(/photographers.*\(Lantern\)/);
  const item = await wayToSecond(page);
  await watch(page);
  await item.click();
  await expectOnlySecond(page);
  for (const way of ['back', 'back', 'forward'] as const) {
    await page.evaluate((words) => {
      window.see.wordsAfterPress(words);
      window.dispatchEvent(new MouseEvent('click'));
    }, FIRST.words.source);
    await page.evaluate((to) => (to === 'back' ? history.back() : history.forward()), way);
    await page.waitForTimeout(600);
    // Past the first page there is nothing of ours any more.
    if (!(await page.locator(BAR).first().isVisible())) break;
    await atRest(page);
    const { seen } = await page.evaluate(() => window.see.wordsSeen());
    expect(seen, `of the first workspace, after going ${way}`).toEqual([]);
    await expect(page.locator('[data-part="account"]')).toContainText(SECOND.name);
  }
});
