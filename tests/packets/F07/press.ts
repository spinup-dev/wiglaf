// What A11-5 asks of each control: it does something with Enter or Space. A click counts, and so does a change of what's drawn.
import type { Page } from '@playwright/test';
import { release, type Show } from './kit.ts';

/** at: which element of the room it is, counted from the first. */
export type Control = { index: number; at: number; tag: string; role: string | null; disabled: boolean; name: string };
const ACTIVATES = new Set(['button', 'tab', 'menuitem', 'checkbox', 'switch', 'radio']);
type ProbeWindow = Window & { __f07Clicks?: number };
type Snapshot = { clicks: number; html: string };

export const installClickProbe = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const probe = window as unknown as ProbeWindow;
    probe.__f07Clicks = 0;
    document.addEventListener(
      'click',
      (event) => {
        probe.__f07Clicks = (probe.__f07Clicks ?? 0) + 1;
        if (event.target instanceof Element && event.target.closest('a[href]')) event.preventDefault();
      },
      true,
    );
    document.addEventListener('submit', (event) => event.preventDefault(), true);
  });

const stateOf = (page: Page, which: number, focus: boolean): Promise<Snapshot | null> =>
  page.evaluate(
    ({ at, giveFocus }) => {
      const probe = window as unknown as ProbeWindow;
      const el = document.querySelectorAll<HTMLElement>('#room *')[at];
      if (!el) return null;
      if (giveFocus) el.focus();
      return { clicks: probe.__f07Clicks ?? 0, html: el.outerHTML };
    },
    { at: which, giveFocus: focus },
  );

const changed = (before: Snapshot, after: Snapshot | null): boolean =>
  after !== null && (after.clicks > before.clicks || after.html !== before.html);

const canActivate = (control: Control): boolean =>
  !control.disabled &&
  (control.tag === 'button' || control.tag === 'a' || (control.role !== null && ACTIVATES.has(control.role)));

const activation = async (page: Page, control: Control): Promise<boolean> => {
  const before = await stateOf(page, control.at, true);
  if (!before) return true;
  await page.keyboard.press('Enter');
  if (changed(before, await stateOf(page, control.at, false))) return true;
  await page.keyboard.press('Space');
  return changed(before, await stateOf(page, control.at, false));
};

/** Each control does something with Enter or Space. */
export const activationFaults = async (options: {
  page: Page;
  show: Show;
  state: string;
  where: string;
  controls: Control[];
}): Promise<string[]> => {
  const { page, show, state, where, controls } = options;
  const faults: string[] = [];
  for (const control of controls.filter(canActivate)) {
    await show(page, state);
    await release(page);
    if (!(await activation(page, control))) faults.push(`${where}: ${control.name} does nothing with Enter or Space`);
  }
  return faults;
};
