import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { addHold, openStage } from '../../visual/lib/pages.ts';
import { actState, partsWithStates, release, THEMES } from '../F07/kit.ts';

type Sample = { part: string; state: string };
type Trace = { last: number; direction: number; turns: number[] };

declare global {
  interface Window {
    inspectLoops: (sample: Sample, faults: Set<string>) => void;
    flashCounter: typeof flashCounter;
    inspectLight: (faults: Set<string>) => (node: Element, index: number) => void;
  }
}

function inspectLoops({ part, state }: Sample, faults: Set<string>) {
  // The board panels follow the mockup in reading order, independent of language.
  const workingState = (target: Element) => {
    const panel = target.closest('[data-part="panel"]');
    if (!panel || state !== 'board') return state;
    const index = [...document.querySelectorAll('[data-part="panel"]')].indexOf(panel);
    if (part === 'Look' && index === 1) return 'working';
    if (part === 'States')
      return (
        new Map([
          [1, 'loading'],
          [2, 'answering'],
          [12, 'sending'],
        ]).get(index) ?? state
      );
    return state;
  };
  const permitted = (target: Element) => {
    const activity = workingState(target);
    const mark = target.closest('[data-move]')?.getAttribute('data-move') ?? '';
    if (mark === 'ring')
      return state.endsWith('.working') || activity === 'sending' || !!target.closest('[aria-busy=true]');
    if (/^bar\d+$/.test(mark)) return state === 'listening';
    if (mark === 'grey') return part === 'Skeleton' || activity === 'loading';
    return (
      /^(?:\w+-)?(?:eyes|open)$/.test(mark) &&
      ['working', 'helper.streaming', 'answering', 'sending'].includes(activity)
    );
  };

  for (const animation of document.getAnimations()) {
    const effect = animation.effect;
    if (!(effect instanceof KeyframeEffect) || effect.getComputedTiming().endTime !== Infinity) continue;
    if (effect.target && permitted(effect.target)) continue;
    faults.add(`endless animation on ${effect.target?.outerHTML.slice(0, 120)}`);
  }
}

function flashCounter(faults: Set<string>) {
  const start = window.hold.now();
  const traces = new Map<string, Trace>();
  // Eight alternating changes make four full light/dark pairs. Keep a sliding second per surface.
  return (key: string, value: number, now: number) => {
    const trace = traces.get(key);
    if (!trace) {
      traces.set(key, { last: value, direction: 0, turns: [] });
      return;
    }
    const direction = Math.sign(value - trace.last);
    if (!direction) return;
    trace.last = value;
    if (direction === trace.direction) return;
    trace.direction = direction;
    trace.turns = trace.turns.filter((at) => now - at < 1000);
    trace.turns.push(now);
    if (trace.turns.length >= 8) faults.add(`${key} flashed four times by ${now - start} ms`);
  };
}

function inspectLight(faults: Set<string>) {
  const record = window.flashCounter(faults);
  const colors = new Map<string, number>();
  const light = (color: string) => {
    const known = colors.get(color);
    if (known !== undefined) return known;
    const [r = 0, g = 0, b = 0, a = 1] = color.match(/[\d.]+/g)?.map(Number) ?? [];
    const value = (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;
    colors.set(color, value);
    return value;
  };
  return (node: Element, index: number) => {
    const now = window.hold.now();
    const style = getComputedStyle(node);
    const key = `${node.tagName}[${index}]`;
    record(`${key} opacity`, Number(style.opacity), now);
    record(`${key} visibility`, Number(style.visibility === 'visible' && style.display !== 'none'), now);
    record(`${key} background`, light(style.backgroundColor), now);
    record(`${key} ink`, light(style.color), now);
    if (style.borderTopStyle !== 'none') record(`${key} border`, light(style.borderTopColor), now);
    if (node instanceof SVGElement) {
      record(`${key} fill`, light(style.fill), now);
      record(`${key} stroke`, light(style.stroke), now);
    }
  };
}

// Sample on the stage clock so timers, CSS and Web Animations advance together.
async function observe(sample: Sample) {
  const faults = new Set<string>();
  const inspect = window.inspectLight(faults);
  const end = window.hold.now() + 10000;
  const frame = () => {
    window.inspectLoops(sample, faults);
    document.querySelectorAll('#stage *').forEach(inspect);
    if (window.hold.now() < end) requestAnimationFrame(frame);
  };
  frame();
  await window.hold.to(end);
  return [...faults];
}

async function checkState(page: Page, sample: Sample) {
  const mounted = await page.evaluate(
    ({ part, state }) => (state === 'board' ? window.stage.screen(part, '') : window.stage.part(part, state)),
    sample,
  );
  if (!mounted) throw new Error(`not built: F21 needs ${sample.part}.${sample.state}`);
  await expect(page.locator('#stage > *').first()).toBeVisible();
  await actState(page, sample.state);
  const faults = await page.evaluate(observe, sample);
  await release(page);
  return faults;
}

const boards = ['Look', 'States', 'Brand'].map((part) => ({ part, states: ['board'] }));

async function runStage(context: BrowserContext, samples: Sample[]) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await addHold(page);
  await openStage(page, 'dark');
  await page.addScriptTag({
    content: `window.flashCounter = ${flashCounter}; window.inspectLoops = ${inspectLoops}; window.inspectLight = ${inspectLight};`,
  });
  for (const theme of THEMES) {
    await page.evaluate((name) => window.stage.theme(name), theme);
    for (const sample of samples) {
      const faults = await checkState(page, sample);
      expect(faults, `${theme} ${sample.part}.${sample.state}`).toEqual([]);
    }
  }
}

test('MOV-9 only working indicators repeat and no area flashes more than three times a second', async ({ context }) => {
  const samples = [...boards, ...partsWithStates()].flatMap(({ part, states }) =>
    states.map((state) => ({ part, state })),
  );
  // Independent stages share the states evenly, including the many button variants.
  const stages = 4;
  await Promise.all(
    Array.from({ length: stages }, (_, i) =>
      runStage(
        context,
        samples.filter((_, j) => j % stages === i),
      ),
    ),
  );
});
