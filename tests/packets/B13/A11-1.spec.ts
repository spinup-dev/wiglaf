// A11-1: Everything works with only a keyboard. Reach and use every control, with a visible focus, in a sensible order.
import { expect, JOIN, SIGN_IN, SIGN_UP, test, type Visitor } from './page.ts';
import { INVITATION, LINK, LOOK } from './server.ts';

const ORDER = {
  [SIGN_IN]: [
    'Continue with Google',
    'Continue with Apple',
    'Use a passkey',
    'field',
    'Email me a link',
    'Start with Wiglaf',
  ],
  [SIGN_UP]: ['Continue with Google', 'Continue with Apple', 'Make a passkey', 'field', 'Email me a link', 'Sign in'],
  [JOIN]: ['Join with Google', 'Join with Apple', 'Use a passkey', 'Email me a link', 'Say no'],
};
const MOST_STOPS = 25;

/** What has the keyboard: 'field' for the one that's typed in, else its words. Undefined for the page itself. */
const focused = ({ page }: Visitor): Promise<string | undefined> =>
  page.evaluate(() => {
    const now = document.activeElement;
    if (!now || now === document.body) return undefined;
    return now instanceof HTMLInputElement ? 'field' : (now.getAttribute('aria-label') ?? now.textContent ?? '').trim();
  });
const tabTo = async (visitor: Visitor, words: string): Promise<void> => {
  for (let stop = 0; stop < MOST_STOPS; stop += 1) {
    await visitor.page.keyboard.press('Tab');
    if ((await focused(visitor)) === words) return;
  }
  throw new Error(`expect(Tab) to reach "${words}" within ${MOST_STOPS} stops`);
};
/** Whether the page looks different while this has the focus. */
const isSeen = async ({ page }: Visitor): Promise<boolean> => {
  const shoot = () => page.screenshot({ animations: 'disabled', caret: 'hide' });
  const withFocus = await shoot();
  const element = await page.evaluateHandle(() => document.activeElement as HTMLElement);
  await element.evaluate((el) => el.blur());
  const without = await shoot();
  await element.evaluate((el) => el.focus({ focusVisible: true } as FocusOptions));
  return !withFocus.equals(without);
};

for (const [path, order] of Object.entries(ORDER))
  test(`A11-1, ${path}: Tab reaches every control in order, and shows where it is`, async ({ visitor }) => {
    await visitor.openReady(path);
    const reached: string[] = [];
    const unseen: string[] = [];
    for (let stop = 0; stop < MOST_STOPS; stop += 1) {
      await visitor.page.keyboard.press('Tab');
      const now = await focused(visitor);
      if (now === undefined || reached.includes(now)) break;
      reached.push(now);
      if (!(await isSeen(visitor))) unseen.push(now);
    }
    expect(reached.filter((words) => order.includes(words))).toEqual(order);
    expect(reached.filter((words) => /terms|privacy/i.test(words)).length, 'the two papers').toBe(2);
    expect(unseen, 'nothing shows that these have the focus').toEqual([]);
  });

test('A11-1: signing in with only the keyboard', async ({ visitor }) => {
  await visitor.openReady(SIGN_IN);
  await tabTo(visitor, 'field');
  await visitor.page.keyboard.type('tara@harbour.example');
  await tabTo(visitor, 'Email me a link');
  await visitor.page.keyboard.press('Enter');
  await expect.poll(() => visitor.server.to(LINK).map(({ body }) => body.email)).toEqual(['tara@harbour.example']);
});

test('A11-1: saying no to an invitation with only the keyboard', async ({ visitor }) => {
  await visitor.openReady(JOIN);
  await expect(visitor.page.locator('body')).toContainText(LOOK.workspace);
  await tabTo(visitor, 'Say no');
  await visitor.page.keyboard.press('Enter');
  await expect
    .poll(() => visitor.server.sent().map(({ path, body }) => [path, body.answer]))
    .toEqual([[INVITATION, 'decline']]);
});
