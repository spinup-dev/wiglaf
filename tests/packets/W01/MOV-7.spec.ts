// MOV-7: it stays smooth, and nothing is laid out again while it moves. Each page change on a computer slowed 4 times: 95 of 100
// frames within 16.7 ms, none over 50, and only transform, opacity and colors change from frame to frame.
//
// The page changes are those of design/motion.json that the shell makes: page-change, window-opens, task-closes, panel-opens both ways,
// and bar-folds both ways. Where the parts are at each moment is for I02. Here they only have to move.
// The times are counted in 3 rounds of at least 100 frames, and the middle round counts. Before each round the page stands still, and a
// machine that can't even draw that in time is waited for: it would say nothing about the app.
import type { Page } from '@playwright/test';
import { addHold } from '../../visual/lib/pages.ts';
import { type App, atRest, expect, type Given, shows, TASK, TODAY, test, WINDOW } from './app.ts';
import { type Change, changesSinceLast, isSmooth, mayChange, middleOf, type Smooth, smoothness } from './frames.ts';
import type { Beat } from './watcher.ts';
import { given } from './worlds.ts';

const SLOWER = 4;
const ROUNDS = 3;
const FRAMES = 100;

type Move = {
  id: string;
  /** What moves, by its data-move, and for how long, both from design/motion.json. */
  part: string;
  ms: number;
  from: string;
  picks?: Given;
  /** What the page hears of it first. */
  event: 'click' | 'keydown' | 'pointerover';
  /** To where it begins, from a page that was just opened or from where it ended. */
  ready(page: Page): Promise<unknown>;
  go(page: Page): Promise<unknown>;
  there(page: Page): Promise<unknown>;
};
const isAt = (page: Page, path: string) => expect(page).toHaveURL(path);
const row = (page: Page) => page.locator('main [data-part="row"]').first();
const side = (page: Page) => page.locator('[data-move="side"]');
const todayInBar = (page: Page) => page.locator('[data-part="sidebar"] a[href="/"]').first();
const fromWindow = async (page: Page): Promise<void> => {
  if (new URL(page.url()).pathname === TODAY) await page.locator(WINDOW).first().click();
  await isAt(page, TASK);
};
const closed = async (page: Page): Promise<void> => {
  if (await side(page).isVisible()) await page.keyboard.press('Escape');
  await expect(side(page)).toBeHidden();
};
const opened = async (page: Page): Promise<void> => {
  if (!(await side(page).isVisible())) await row(page).click();
  await expect(side(page)).toBeVisible();
};
/** One of the two bars, and not the other. */
const isBar = async (page: Page, bar: 'rail' | 'sidebar'): Promise<void> => {
  await expect.poll(() => shows(page, `[data-part="${bar}"]`)).toBe(true);
  await expect.poll(() => shows(page, `[data-part="${bar === 'rail' ? 'sidebar' : 'rail'}"]`)).toBe(false);
};
const overBar = (page: Page) => page.mouse.move(30, 200);
const overPage = (page: Page) => page.mouse.move(900, 450);

const MOVES: Move[] = [
  {
    id: 'page-change',
    part: 'new-page',
    ms: 240,
    from: TASK,
    event: 'click',
    // A task that wasn't opened from its window: then Today in the left bar is a plain change of page.
    ready: async (page) => {
      if (new URL(page.url()).pathname === TASK) return;
      await page.goto(TASK);
      await atRest(page);
    },
    go: (page) => todayInBar(page).click({ noWaitAfter: true }),
    there: (page) => isAt(page, TODAY),
  },
  {
    id: 'window-opens',
    part: 'window',
    ms: 360,
    from: TODAY,
    event: 'click',
    ready: async (page) => {
      if (new URL(page.url()).pathname !== TODAY) await page.keyboard.press('Escape');
      await isAt(page, TODAY);
    },
    go: (page) => page.locator(WINDOW).first().click({ noWaitAfter: true }),
    there: (page) => isAt(page, TASK),
  },
  {
    id: 'task-closes',
    part: 'window',
    ms: 270,
    from: TODAY,
    event: 'keydown',
    ready: fromWindow,
    go: (page) => page.keyboard.press('Escape'),
    there: (page) => isAt(page, TODAY),
  },
  {
    id: 'panel-opens',
    part: 'side',
    ms: 220,
    from: TASK,
    event: 'click',
    ready: closed,
    go: (page) => row(page).click({ noWaitAfter: true }),
    there: (page) => expect(side(page)).toBeVisible(),
  },
  {
    id: 'panel-opens, closed again',
    part: 'side',
    ms: 150,
    from: TASK,
    event: 'keydown',
    ready: opened,
    go: (page) => page.keyboard.press('Escape'),
    there: (page) => expect(side(page)).toBeHidden(),
  },
  {
    id: 'bar-folds',
    part: 'folded-bar',
    ms: 260,
    from: TODAY,
    picks: given({ live: true }),
    event: 'pointerover',
    ready: (page) => overBar(page).then(() => isBar(page, 'sidebar')),
    go: overPage,
    there: (page) => isBar(page, 'rail'),
  },
  {
    id: 'bar-folds, opened again',
    part: 'folded-bar',
    ms: 260,
    from: TODAY,
    picks: given({ live: true }),
    event: 'pointerover',
    ready: (page) => overPage(page).then(() => isBar(page, 'rail')),
    go: overBar,
    there: (page) => isBar(page, 'sidebar'),
  },
];

const openAt = (app: App, { from, picks = given() }: Move, before?: (page: Page) => Promise<unknown>): Promise<Page> =>
  app.open({ path: from, given: picks, ...(before ? { before } : {}) });

const STILL_MS = 500;
const WAIT_MS = 120_000;
/** Until this machine draws a page that stands still in time. */
const quiet = async (page: Page): Promise<void> => {
  const until = Date.now() + WAIT_MS;
  while (Date.now() < until) {
    const beats = page.evaluate((ms) => window.see.beats('still', ms), STILL_MS);
    await page.evaluate(() => window.dispatchEvent(new Event('still')));
    if (isSmooth(smoothness(await beats))) return;
    await page.waitForTimeout(1000);
  }
  throw new Error(`This machine is too busy to measure: it can't draw a page that stands still. Run it again alone`);
};
/** At least 100 frames of one movement, done again and again. */
const round = async (page: Page, move: Move): Promise<Beat[]> => {
  const found: Beat[] = [];
  while (found.length < FRAMES) {
    await move.ready(page);
    await page.waitForTimeout(move.ms + 100);
    const beats = page.evaluate(([event, ms]) => window.see.beats(event, ms), [move.event, move.ms] as const);
    await move.go(page);
    found.push(...(await beats));
    await move.there(page);
  }
  return found;
};
for (const move of MOVES)
  test(`MOV-7: ${move.id}, 95 of 100 frames in time and none over 50 ms`, async ({ app }) => {
    test.setTimeout(300_000);
    const rounds: Smooth[] = [];
    for (let i = 0; i < ROUNDS; i += 1) {
      const page = await openAt(app, move);
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: SLOWER });
      await quiet(page);
      rounds.push(smoothness(await round(page, move)));
      await page.close();
    }
    const middle = middleOf(rounds);
    expect(middle.frames).toBeGreaterThanOrEqual(FRAMES);
    expect(isSmooth(middle), `in time, and the longest in beats of 16.7 ms: ${JSON.stringify(rounds)}`).toBe(true);
  });

const STEP_MS = 16;
const to = (page: Page, ms: number): Promise<void> => page.evaluate((at) => window.hold.to(at), ms);
/** With the clock held still: what changed in each step of 16 ms, without the first. There the new page is laid out, once. */
const stepsOf = async (page: Page, move: Move): Promise<Change[][]> => {
  const start = await page.evaluate(() => window.hold.now());
  await changesSinceLast(page);
  const steps: Change[][] = [];
  for (let ms = STEP_MS; ms < move.ms; ms += STEP_MS) {
    await to(page, start + ms);
    steps.push(await changesSinceLast(page));
  }
  return steps.slice(1);
};
const saying = ({ part, prop }: Change): string => `${part}: ${prop}`;
for (const move of MOVES)
  test(`MOV-7: ${move.id}, only transform, opacity and colors change`, async ({ app }) => {
    const page = await openAt(app, move, addHold);
    /** Goes on with the held clock until it holds. */
    const during = async (what: Promise<unknown>): Promise<void> => {
      let isDone = false;
      const ended = what.finally(() => {
        isDone = true;
      });
      while (!isDone) await to(page, (await page.evaluate(() => window.hold.now())) + STEP_MS);
      await ended;
    };
    await during(atRest(page));
    await during(move.ready(page));
    await to(page, (await page.evaluate(() => window.hold.now())) + 1000);
    await move.go(page);
    const steps = await stepsOf(page, move);
    const wrong = steps.flatMap((step) => step.filter((change) => !mayChange(change)).map(saying));
    expect([...new Set(wrong)]).toEqual([]);
    const moving = steps.filter((step) =>
      step.some(({ part, prop }) => part === move.part && mayChange({ part, prop })),
    );
    expect(moving.length, `steps in which [data-move="${move.part}"] moves`).toBeGreaterThanOrEqual(3);
  });
