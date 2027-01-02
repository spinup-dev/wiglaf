// MOV-4: with less motion, nothing moves on the web.
// Every drawn state of every web part, in both themes, with the system's less-motion setting on: no animation runs,
// and the last state is already there at the next frame.
import { type Browser, expect, type Page, test } from '@playwright/test';
import { openPartPage, partsWithStates, release, type Show, showPart, THEMES, type Theme } from './kit.ts';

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

const CHANGING = 'the last state was not there at the next frame; it was still changing';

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
  if (first !== second || second !== third) faults.push(`${where}: ${CHANGING}`);
  return faults;
};

const stateFaults = async (page: Page, where: string, state: string, show: Show): Promise<string[]> => {
  await show(page, state);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(undefined))));
  const faults = await stableFaults(page, `${where}.${state}`);
  await release(page);
  return faults;
};

const themeFaults = async (browser: Browser, part: string, states: string[], theme: Theme): Promise<string[]> => {
  const { context, page } = await openPartPage(browser, theme, 'reduce');
  try {
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!reduced) return [`${theme}: the page does not see the less-motion setting`];
    const faults: string[] = [];
    for (const state of states) faults.push(...(await stateFaults(page, `${theme} ${part}`, state, showPart(part))));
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

// Planted cases, which need no part: one for each thing the check above says it finds, and honest ones that it lets through.
const TURN = '@keyframes turn { to { rotate: 1turn } }';
const PLANTS: [what: string, html: string, faults: string[]][] = [
  [
    'a ring that turns without end',
    `<style>${TURN} p { animation: turn 1s linear infinite }</style><p>Sending</p>`,
    ['an animation is running, 1000 ms', 'p still has an animation turn', CHANGING],
  ],
  [
    'a movement that a script starts',
    "<p>Sending</p><script>document.querySelector('p').animate({ opacity: [0, 1] }, { duration: 60000 })</script>",
    ['an animation is running, 60000 ms', CHANGING],
  ],
  [
    'a fade that is still set on what stands still',
    '<style>p { transition: opacity 0.2s }</style><p>Sent</p>',
    ['p still has a transition of 0.2s'],
  ],
  [
    'a last state that comes step by step',
    "<p>Sent</p><script>let at = 0; const step = () => { document.querySelector('p').style.width = (at += 1) + 'px'; requestAnimationFrame(step) }; step()</script>",
    [CHANGING],
  ],
];
const HONEST: [what: string, html: string][] = [
  ['words that stand still', '<p>Sent</p>'],
  [
    'movement that goes away with less motion',
    `<style>${TURN} @media (prefers-reduced-motion: no-preference) { p { animation: turn 1s infinite; transition: opacity 0.2s } }</style><p>Sent</p>`,
  ],
];

for (const [what, html, faults] of [...PLANTS, ...HONEST.map(([name, body]) => [name, body, []] as const)])
  test(`${faults.length ? 'finds' : 'lets through'} ${what}`, async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    const found = await stateFaults(page, 'plant', 'one', (on) =>
      on.setContent(`<!doctype html><div id="room">${html}</div>`),
    );
    await context.close();
    expect(found).toEqual(faults.map((fault) => `plant.one: ${fault}`));
  });
