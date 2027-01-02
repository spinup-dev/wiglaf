// Plays one movement of ours with the clock held, and looks at it at each of its moments.
import type { Browser, Locator, Page } from '@playwright/test';
import type { DrawnStep } from '../../../contracts/protocol/drawn.ts';
import type { Motion, Theme } from './drawings.ts';
import { momentFaults, type Seen, withAbsent } from './movement.ts';
import { addHold, openStage } from './pages.ts';

type Act = { at: number; do(): Promise<void> };
/** A press is down for 60 ms. That's times.tap of motion.json. */
const TAP = 60;

const named = (page: Page, name: string): Locator =>
  page.locator(`[data-move="${name}"], [data-part="${name}"]`).first();
const pointerActs = (page: Page, step: DrawnStep): Act[] | undefined => {
  const to = (name: string) => named(page, name).hover({ force: true, noWaitAfter: true });
  if ('press' in step)
    return [
      { at: step.at - TAP, do: () => to(step.press).then(() => page.mouse.down()) },
      { at: step.at, do: () => page.mouse.up() },
    ];
  if ('hover' in step) return [{ at: step.at, do: () => to(step.hover) }];
  return 'leave' in step ? [{ at: step.at, do: () => page.mouse.move(-1, -1) }] : undefined;
};
const actsOf = (page: Page, step: DrawnStep, index: number): Act[] => {
  const pointed = pointerActs(page, step);
  if (pointed) return pointed;
  if ('key' in step) return [{ at: step.at, do: () => page.keyboard.press(step.key) }];
  if ('write' in step) return [{ at: step.at, do: () => page.keyboard.type(step.write) }];
  return [{ at: step.at, do: () => page.evaluate((i) => window.stage.run(i), index) }];
};

/** The held clock begins at 0. The first thing that happens is a little after that, and every moment is counted from `zero`. */
const LEAD = 40;
export const playAndLook = async (page: Page, motion: Motion, theme: Theme, steps: DrawnStep[]): Promise<string[]> => {
  const acts = steps.flatMap((step, i) => actsOf(page, step, i));
  const zero = LEAD - Math.min(0, ...acts.map((a) => a.at), ...motion.shots);
  const shots = [...motion.shots].sort((a, b) => a - b);
  const looks: Act[] = shots.map((ms) => ({
    at: ms,
    do: async () => {
      seen.push(await page.evaluate(() => window.measure.moving()));
    },
  }));
  const seen: Seen[] = [];
  const all = [...acts.map((a) => ({ ...a, first: 0 })), ...looks.map((a) => ({ ...a, first: 1 }))];
  for (const { at, do: run } of all.sort((a, b) => a.at - b.at || a.first - b.first)) {
    await page.evaluate((ms) => window.hold.to(ms), zero + at);
    await run();
  }
  return withAbsent(seen).flatMap((now, i) => momentFaults(motion, shots[i] ?? 0, theme, now));
};

export const movementFaults = async (browser: Browser, motion: Motion, theme: Theme): Promise<string[]> => {
  const [width, height] = motion.scene;
  const context = await browser.newContext({
    viewport: { width: Math.max(width, 800), height: Math.max(height, 600) },
  });
  const page = await context.newPage();
  await addHold(page);
  await openStage(page, theme);
  const steps = await page.evaluate(([id, scene]) => window.stage.move(id, scene), [motion.id, motion.scene] as const);
  const faults = steps
    ? await playAndLook(page, motion, theme, steps as DrawnStep[])
    : [`not built: no drawn.tsx holds out the movement ${motion.id}`];
  await context.close();
  return faults.map((fault) => `${theme}, ${fault}`);
};
