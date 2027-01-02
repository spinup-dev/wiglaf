// What A11-5 knows of an open dialog: the guards at its two ends, and that Tab stays in it.
// A library puts an empty, hidden thing that takes the focus before and after the box. It may, when it hands the focus on.
import type { Page } from '@playwright/test';

/** Set here and only here, on a guard that was seen to do its work. */
export const GUARD = 'data-f07-guard';
const DIALOG = '[role="dialog"], [role="alertdialog"]';
/** Hidden itself, with nothing in it, no role, and no control of the browser's. */
const MAYBE =
  '#room [aria-hidden="true"][tabindex="0"]:empty:not([role], button, a, input, select, textarea, summary, [contenteditable])';

/**
 * Gives the focus to each thing that could be a guard. It's one when the focus goes on, within two frames, to something in
 * the dialog that it stands in or right beside.
 */
export const markGuards = (page: Page): Promise<void> =>
  page.evaluate(
    async ({ mark, dialogs, maybe }) => {
      const frame = () => new Promise((done) => requestAnimationFrame(done));
      const dialogOf = (el: Element): Element | undefined =>
        el.closest(dialogs) ??
        [el.previousElementSibling, el.nextElementSibling].find((beside) => beside?.matches(dialogs)) ??
        undefined;
      const handsOn = async (el: HTMLElement): Promise<boolean> => {
        el.focus();
        await frame();
        await frame();
        const now = document.activeElement?.closest('[aria-hidden="true"]') ? null : document.activeElement;
        const dialog = dialogOf(el);
        return now !== dialog && Boolean(dialog?.contains(now));
      };
      const had = document.activeElement as HTMLElement | null;
      const all = [...document.querySelectorAll<HTMLElement>(maybe)];
      const guards: HTMLElement[] = [];
      for (const el of all) if (await handsOn(el)) guards.push(el);
      for (const el of document.querySelectorAll<HTMLElement>('#room *')) el.toggleAttribute(mark, guards.includes(el));
      if (!all.length) return;
      (document.activeElement as HTMLElement).blur();
      had?.focus();
    },
    { mark: GUARD, dialogs: DIALOG, maybe: MAYBE },
  );

const MODAL = '#room [aria-modal="true"]';
/** The focus goes into the dialog. Says how many things in it could take the focus. */
const enter = (page: Page, index: number): Promise<number> =>
  page.evaluate(
    ({ modal, at }) => {
      const dialog = document.querySelectorAll<HTMLElement>(modal)[at];
      if (!dialog?.checkVisibility()) return 0;
      const inside = [...dialog.querySelectorAll<HTMLElement>('*')].filter((el) => el.tabIndex >= 0);
      for (const el of inside) {
        el.focus();
        if (dialog.contains(document.activeElement)) break;
      }
      return inside.length;
    },
    { modal: MODAL, at: index },
  );
const isInside = (page: Page, index: number): Promise<boolean> =>
  page.evaluate(
    async ({ modal, at }) => {
      await new Promise((done) => requestAnimationFrame(done));
      return Boolean(document.querySelectorAll(modal)[at]?.contains(document.activeElement));
    },
    { modal: MODAL, at: index },
  );
const leavesWith = async (page: Page, index: number, key: string): Promise<boolean> => {
  const count = await enter(page, index);
  for (let step = 0; count > 0 && step < count + 2; step += 1) {
    await page.keyboard.press(key);
    if (!(await isInside(page, index))) return true;
  }
  return false;
};

/** A dialog that says nothing else can be used (aria-modal) has to keep the keyboard, both ways round. */
export const leavingFaults = async (page: Page, where: string): Promise<string[]> => {
  const faults: string[] = [];
  const count = await page.locator(MODAL).count();
  for (let index = 0; index < count; index += 1)
    for (const key of ['Tab', 'Shift+Tab'])
      if (await leavesWith(page, index, key)) faults.push(`${where}: ${key} leaves the open dialog`);
  return faults;
};
