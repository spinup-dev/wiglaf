// How the parts move, against design/motion.json. Slowed down, so that the middle of a movement can be looked at.
import { expect, type Page, test } from '@playwright/test';
import { close, named, open, show } from './open.ts';

test.afterAll(close);

const MENU = [
  { label: 'Rename', icon: 'pencil' },
  { label: 'Delete', icon: 'trash', bad: true },
];
const VIEWS = [
  { id: 'list', label: 'List' },
  { id: 'board', label: 'Board' },
  { id: 'calendar', label: 'Calendar' },
];
type Edge = { right: number; top: number; width: number };
/** Writes down where a part is, at each frame from now on. */
const follow = (page: Page, part: string): Promise<void> =>
  page.evaluate((name) => {
    const seen: Edge[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const box = document.querySelector(`[data-part="${name}"]`)?.getBoundingClientRect();
      if (box) seen.push({ right: box.right, top: box.top, width: box.width });
      requestAnimationFrame(look);
    };
    look();
  }, part);
const seen = (page: Page): Promise<Edge[]> => page.evaluate(() => (window as unknown as { seen: Edge[] }).seen);
const menu = (page: Page, isOpen: boolean) => show(page, 'Menu', { label: 'More', items: MENU, isOpen });

/** The worst one: React Native throws here, React takes the whole page away, and the person looks at nothing.
 *  The reason's height is moved from our code and its opacity by the phone, in one style. SPEC.md 14.5 says how: "Where
 *  motion.json names a width or a height, the library gets there by scaling." */
test('a page stays when a Field says what is wrong, and when it is right again', async ({ page }) => {
  const thrown: string[] = [];
  page.on('pageerror', (error) => thrown.push(error.message));
  await open(page);
  const field = (error: string | undefined) => show(page, 'Field', { label: 'Your email', value: 'meera@', error });
  await field(undefined);
  await field('Not complete');
  await expect.soft(page.getByText('Not complete')).toBeVisible();
  await field('');
  await expect.soft(page.getByText('Your email')).toBeVisible();
  expect(thrown).toEqual([]);
});

/** menu: "It grows from the corner at the button", which is the one at the top and the end. */
test('a Menu grows from the corner at its button', async ({ page }) => {
  await open(page, { slow: 8 });
  await menu(page, false);
  await follow(page, 'panel');
  await menu(page, true);
  await page.waitForTimeout(1400);
  const all = await seen(page);
  const last = all.at(-1) as Edge;
  const away = all
    .filter((at) => at.width < last.width - 1)
    .map((at) => Math.abs(at.right - last.right) + Math.abs(at.top - last.top));
  expect(away.length).toBeGreaterThan(0);
  expect(Math.max(...away)).toBeLessThanOrEqual(2);
});

test('a Menu grows each time it opens, not only the first', async ({ page }) => {
  await open(page, { slow: 8 });
  await menu(page, true);
  await menu(page, false);
  await page.waitForTimeout(900);
  await follow(page, 'panel');
  await menu(page, true);
  await page.waitForTimeout(1400);
  const widths = (await seen(page)).map((at) => at.width);
  expect(Math.min(...widths)).toBeLessThan(Math.max(...widths) - 5);
});

/** faces: a helper at work follows it with its eyes, which go to the other side after 1,500 ms. */
test('the eyes of a helper at work move', async ({ page }) => {
  await open(page);
  await show(page, 'Face', { helper: 'web', state: 'working' });
  const shots = new Set<string>();
  for (let i = 0; i < 14; i += 1) {
    shots.add((await named(page, 'face').screenshot()).toString('base64'));
    await page.waitForTimeout(250);
  }
  expect(shots.size).toBeGreaterThan(1);
});

const turnOf = (page: Page): Promise<{ at: number; degrees: number }> =>
  named(page, 'ring').evaluate((el) => {
    const { a, b } = new DOMMatrix(getComputedStyle(el).transform);
    return { at: performance.now(), degrees: (Math.atan2(b, a) * 180) / Math.PI };
  });
/** button: the ring turns 500 degrees in 900 ms, once round in 648. SPEC.md 16.3 fails a movement that is 40% slower. */
test('the ring of a busy Button turns as quickly as drawn', async ({ page }) => {
  await open(page);
  await show(page, 'Button', { label: 'Save', state: 'working' });
  const speeds: number[] = [];
  for (let i = 0; i < 9; i += 1) {
    const from = await turnOf(page);
    await page.waitForTimeout(60);
    const to = await turnOf(page);
    speeds.push(((to.degrees - from.degrees + 360) % 360) / (to.at - from.at));
  }
  const middle = speeds.sort((a, b) => a - b)[4] as number;
  expect(middle).toBeGreaterThan((500 / 900) * 0.85);
  expect(middle).toBeLessThan((500 / 900) * 1.15);
});

const groundOf = (page: Page, view: string): Promise<string> =>
  named(page, view).evaluate((el) => getComputedStyle(el).backgroundColor);
/** choose: "The mark travels from the old choice to the new one." */
test('only the mark travels: the new view has no ground of its own before the mark is there', async ({ page }) => {
  await open(page, { slow: 10 });
  const views = (value: string) => show(page, 'Segments', { items: VIEWS, value, isTracked: true });
  await views('list');
  await views('calendar');
  expect(await groundOf(page, 'seg2')).toBe('rgba(0, 0, 0, 0)');
});
test('the mark stands still when Segments comes: nobody chose anything yet', async ({ page }) => {
  await open(page, { slow: 10 });
  await show(page, 'Segments', { items: VIEWS, value: 'calendar', isTracked: true });
  const [mark, view] = await Promise.all(
    ['mark', 'seg2'].map((part) => named(page, part).evaluate((el) => el.getBoundingClientRect().left)),
  );
  expect(Math.abs((mark as number) - (view as number))).toBeLessThanOrEqual(1);
});

test('held: with less motion every change is simply there', async ({ page }) => {
  await open(page, { still: true, slow: 10 });
  const change = async (name: string, from: Record<string, unknown>, to: Record<string, unknown>) => {
    await show(page, name, from);
    await page.evaluate(() => window.phone.heard.runs.splice(0));
    await show(page, name, { ...from, ...to });
    expect(await page.evaluate(() => window.phone.heard.runs), name).toEqual([]);
  };
  await change('Switch', { label: 'Notify', value: false }, { value: true });
  await change('Check', { label: 'Task', value: false }, { value: true });
  await change('Segments', { items: VIEWS, value: 'list' }, { value: 'board' });
  await change('Menu', { label: 'More', items: MENU, isOpen: true }, { isOpen: false });
  await change('Field', { label: 'Key', value: 'a', error: '' }, { error: 'Not complete' });
  await show(page, 'Button', { label: 'Save', state: 'working' });
  const first = await turnOf(page);
  await page.waitForTimeout(150);
  expect((await turnOf(page)).degrees).toBe(first.degrees);
});
