// MOV-4: with less motion, nothing moves on the web.
// Every drawn state of every web part, in both themes, with the system's less-motion setting on: no animation runs,
// and the last state is already there at the next frame.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { actState, mountPart, openPartPage, partsWithStates, release, THEMES, type Theme } from './kit.ts';

const PICTURED = [
  'color',
  'background-color',
  'border-top-color',
  'border-bottom-color',
  'box-shadow',
  'outline-color',
  'outline-width',
  'opacity',
  'transform',
  'translate',
  'scale',
  'rotate',
  'width',
  'height',
  'top',
  'left',
  'right',
  'bottom',
  'padding-top',
  'padding-bottom',
  'margin-top',
  'margin-bottom',
  'gap',
  'visibility',
];

const animationFaults = (page: Page, where: string): Promise<string[]> =>
  page.evaluate(
    (name) =>
      document.getAnimations().flatMap((animation) => {
        const duration = Number(animation.effect?.getComputedTiming().duration ?? 0);
        if (animation.playState !== 'running' || !(duration > 0)) return [];
        const length = duration === Number.POSITIVE_INFINITY ? 'endless' : `${duration} ms`;
        return [`${name}: an animation is running, ${length}`];
      }),
    where,
  );

const transitionFaults = (page: Page, where: string): Promise<string[]> =>
  page.evaluate((name) => {
    const room = document.getElementById('room');
    if (!room) return [`${name}: nothing is on the stage`];
    return [...room.querySelectorAll('*')].flatMap((el) => {
      const duration = getComputedStyle(el).transitionDuration;
      const longest = Math.max(...duration.split(',').map((value) => Number.parseFloat(value) || 0));
      return longest > 0 ? [`${name}: ${el.tagName.toLowerCase()} still has a transition of ${duration}`] : [];
    });
  }, where);

const keyframeFaults = (page: Page, where: string): Promise<string[]> =>
  page.evaluate((name) => {
    const room = document.getElementById('room');
    if (!room) return [`${name}: nothing is on the stage`];
    return [...room.querySelectorAll('*')].flatMap((el) => {
      const style = getComputedStyle(el);
      const runs = style.animationName !== 'none' && Number.parseFloat(style.animationDuration || '0') > 0;
      return runs ? [`${name}: ${el.tagName.toLowerCase()} still has an animation ${style.animationName}`] : [];
    });
  }, where);

const runningFaults = async (page: Page, where: string): Promise<string[]> => [
  ...(await animationFaults(page, where)),
  ...(await transitionFaults(page, where)),
  ...(await keyframeFaults(page, where)),
];

const pictureOf = (page: Page, props: string[]): Promise<string> =>
  page.evaluate((names) => {
    const room = document.getElementById('room');
    if (!room) return '';
    return [...room.querySelectorAll('*')]
      .map((el) => {
        const style = getComputedStyle(el);
        return [
          el.tagName.toLowerCase(),
          el.getAttribute('data-part') ?? '',
          el.getAttribute('data-icon') ?? '',
          (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
          ...names.map((name) => style.getPropertyValue(name)),
        ].join('|');
      })
      .join('\n');
  }, props);

const stableFaults = async (page: Page, where: string): Promise<string[]> => {
  const faults = await runningFaults(page, where);
  const first = await pictureOf(page, PICTURED);
  await page.waitForTimeout(120);
  const second = await pictureOf(page, PICTURED);
  await page.waitForTimeout(160);
  const third = await pictureOf(page, PICTURED);
  if (first !== second || second !== third)
    faults.push(`${where}: the last state was not there at the next frame; it was still changing`);
  return faults;
};

const stateFaults = async (page: Page, part: string, state: string, theme: string): Promise<string[]> => {
  await mountPart(page, part, state);
  await actState(page, state);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
  const faults = await stableFaults(page, `${theme} ${part}.${state}`);
  await release(page);
  return faults;
};

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme, 'reduce');
  try {
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!reduced) return [`${theme}: the page does not see the less-motion setting`];
    const faults: string[] = [];
    for (const state of states) faults.push(...(await stateFaults(page, part, state, theme)));
    return faults;
  } finally {
    await context.close();
  }
};

for (const { part, states } of partsWithStates())
  test(part, async ({ browser }) => {
    const faults = (await Promise.all(THEMES.map((theme) => themeFaults(browser, part, states, theme)))).flat();
    expect(faults).toEqual([]);
  });
