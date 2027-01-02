// What A11-5 checks for one part and state: axe, names and structure, the Tab walk and Enter/Space.
import type { Page } from '@playwright/test';
import { axeFaults } from './axe.ts';
import { release, type Show } from './kit.ts';

export const SELECTOR = [
  'button',
  'a[href]',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  '[role="button"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[role="checkbox"]',
  '[role="switch"]',
  '[role="radio"]',
  '[tabindex]',
].join(', ');
const ACTIVATES = new Set(['button', 'tab', 'menuitem', 'checkbox', 'switch', 'radio']);
export type Control = { index: number; tag: string; role: string | null; disabled: boolean; name: string };
export type Audit = { faults: string[]; controls: Control[] };
type ProbeWindow = Window & { __f07Clicks?: number; __f07Before?: Map<string, string> };
type Snapshot = { clicks: number; html: string };

export const audit = (page: Page, where: string): Promise<Audit> =>
  page.evaluate(
    ({ selector, name }) => {
      const room = document.getElementById('room');
      if (!room?.firstElementChild) return { faults: [`${name}: nothing is on the stage`], controls: [] };
      const shown = (el: Element): boolean => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return (
          box.width > 0 &&
          box.height > 0 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none' &&
          Number(style.opacity) > 0
        );
      };
      const describe = (el: Element): string =>
        el.getAttribute('data-part') ||
        el.getAttribute('aria-label') ||
        el.textContent?.trim().slice(0, 24) ||
        el.tagName.toLowerCase();
      const idText = (ids: string): string =>
        ids
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
          .filter(Boolean)
          .join(' ');
      const valueName = (el: Element): string =>
        el.matches('input[type="button"], input[type="submit"], input[type="reset"]')
          ? (el as HTMLInputElement).value.trim()
          : '';
      const fieldName = (el: Element): string => {
        if (!el.matches('input, select, textarea')) return '';
        const labels = [...((el as HTMLInputElement).labels ?? [])]
          .map((label) => label.textContent?.trim() ?? '')
          .filter(Boolean);
        return labels.length ? labels.join(' ') : valueName(el);
      };
      const imgAltOf = (el: Element): string =>
        [...el.querySelectorAll('img[alt]')]
          .map((img) => img.getAttribute('alt')?.trim() ?? '')
          .filter(Boolean)
          .join(' ');
      const nameOf = (el: Element): string => {
        const labelled = el.getAttribute('aria-labelledby');
        return (
          (labelled ? idText(labelled) : '') ||
          el.getAttribute('aria-label')?.trim() ||
          fieldName(el) ||
          el.getAttribute('title')?.trim() ||
          (el instanceof HTMLImageElement ? el.getAttribute('alt')?.trim() : '') ||
          (el.textContent ?? '').replace(/\s+/g, ' ').trim() ||
          imgAltOf(el)
        );
      };
      const svgNameFault = (el: Element, role: string): string[] => {
        if (!['img', 'graphics-symbol'].includes(role)) return [];
        const [by, label] = ['aria-labelledby', 'aria-label'].map((name) => el.getAttribute(name) ?? '');
        const says = [idText(by ?? ''), label, el.querySelector('title')?.textContent];
        return says.some((text) => text?.trim()) ? [] : [`${name}: an svg image has no name`];
      };
      const svgFault = (el: Element): string[] => {
        if (el.closest('[aria-hidden="true"]') || el.parentElement?.closest('svg')) return [];
        const role = el.getAttribute('role');
        return role === null
          ? [`${name}: an svg is neither hidden nor given a role and a name`]
          : svgNameFault(el, role);
      };
      const tabFault = (el: Element): string[] => {
        const tabIndex = Number(el.getAttribute('tabindex'));
        return tabIndex > 0 ? [`${name}: ${describe(el)} has tabindex ${tabIndex}; only 0 or -1`] : [];
      };
      const hiddenFault = (el: Element): string[] =>
        el.closest('[aria-hidden="true"]') &&
        el.matches(`${selector}, [contenteditable="true"]`) &&
        !el.matches(':disabled')
          ? [`${name}: ${describe(el)} can get focus while inside aria-hidden`]
          : [];
      const nestedFault = (el: Element): string[] =>
        el.matches(selector) && shown(el) && el.parentElement?.closest(selector)
          ? [`${name}: ${describe(el)} is a control inside another control`]
          : [];
      const imgFault = (el: Element): string[] =>
        el.tagName === 'IMG' && !el.hasAttribute('alt') ? [`${name}: an image has no alt`] : [];
      const elementFault = (el: Element): string[] => [
        ...imgFault(el),
        ...(el.tagName.toLowerCase() === 'svg' ? svgFault(el) : []),
        ...tabFault(el),
        ...hiddenFault(el),
        ...nestedFault(el),
      ];
      const all = [...room.querySelectorAll('*')];
      const ids = new Map<string, number>();
      for (const el of all) if (el.id) ids.set(el.id, (ids.get(el.id) ?? 0) + 1);
      const idFaults = [...ids]
        .filter(([, count]) => count > 1)
        .map(([id, count]) => `${name}: id "${id}" appears ${count} times`);
      const controlEls = all.filter((el) => el.matches(selector) && shown(el));
      controlEls.forEach((el, index) => {
        el.setAttribute('data-f07-i', String(index));
      });
      const controls: Control[] = controlEls.map((el, index) => ({
        index,
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role'),
        disabled: el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true',
        name: describe(el),
      }));
      const nameFaults = controlEls
        .filter((el) => !nameOf(el))
        .map((el) => `${name}: ${describe(el)} has no name for a screen reader`);
      return {
        faults: [...idFaults, ...all.flatMap(elementFault), ...nameFaults],
        controls,
      };
    },
    { selector: SELECTOR, name: where },
  );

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

const beforeTab = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const probe = window as unknown as ProbeWindow;
    const list = [...document.querySelectorAll('#room [data-f07-i]')];
    const sig = (el: Element): string => {
      const style = getComputedStyle(el);
      return [
        style.outlineStyle,
        style.outlineWidth,
        style.outlineColor,
        style.boxShadow,
        style.borderTopColor,
        style.borderBottomColor,
        style.backgroundColor,
        style.color,
      ].join('|');
    };
    probe.__f07Before = new Map(list.map((el) => [el.getAttribute('data-f07-i') ?? '', sig(el)]));
  });

type Seen = { i: string; after: string; before: string | undefined; label: string };

const afterTab = (page: Page): Promise<Seen | null> =>
  page.evaluate(() => {
    const probe = window as unknown as ProbeWindow;
    const active = document.activeElement as HTMLElement | null;
    if (!active?.closest('#room')) return null;
    const control = (active.closest('[data-f07-i]') as HTMLElement | null) ?? active;
    const i = control.getAttribute('data-f07-i') ?? '';
    const style = getComputedStyle(control);
    const after = [
      style.outlineStyle,
      style.outlineWidth,
      style.outlineColor,
      style.boxShadow,
      style.borderTopColor,
      style.borderBottomColor,
      style.backgroundColor,
      style.color,
    ].join('|');
    return {
      i,
      after,
      before: probe.__f07Before?.get(i),
      label: control.getAttribute('data-part') || control.textContent?.trim().slice(0, 24) || control.tagName,
    };
  });

const seenFaults = (seen: Seen, where: string, reached: Set<string>, controls: Control[]): string[] => {
  if (!seen.i || reached.has(seen.i)) return [];
  reached.add(seen.i);
  const out: string[] = [];
  if (seen.before !== undefined && seen.after === seen.before) out.push(`${where}: ${seen.label} has no visible focus`);
  if (controls[Number(seen.i)]?.disabled) out.push(`${where}: ${seen.label} is disabled yet gets focus`);
  return out;
};

export const walkFaults = async (page: Page, where: string, controls: Control[]): Promise<string[]> => {
  const faults: string[] = [];
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    const body = document.body;
    body.setAttribute('tabindex', '-1');
    body.focus();
    body.removeAttribute('tabindex');
  });
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(undefined)))),
  );
  await beforeTab(page);
  const reached = new Set<string>();
  for (let step = 0; step < Math.min(80, controls.length + 6); step += 1) {
    await page.keyboard.press('Tab');
    const seen = await afterTab(page);
    if (!seen) break;
    faults.push(...seenFaults(seen, where, reached, controls));
  }
  const missing = controls
    .filter((control) => !control.disabled && !reached.has(String(control.index)))
    .map((control) => `${where}: ${control.name} cannot be reached with Tab`);
  return [...faults, ...missing];
};

const stateOf = (page: Page, index: number, focus: boolean): Promise<Snapshot | null> =>
  page.evaluate(
    ({ selector, at, giveFocus }) => {
      const probe = window as unknown as ProbeWindow;
      const list = [...document.querySelectorAll(`#room ${selector}`)].filter((el) => {
        const box = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
      });
      const el = list[at] as HTMLElement | undefined;
      if (!el) return null;
      if (giveFocus) el.focus();
      return { clicks: probe.__f07Clicks ?? 0, html: el.outerHTML };
    },
    { selector: SELECTOR, at: index, giveFocus: focus },
  );

const changed = (before: Snapshot, after: Snapshot | null): boolean =>
  after !== null && (after.clicks > before.clicks || after.html !== before.html);

const canActivate = (control: Control): boolean =>
  !control.disabled &&
  (control.tag === 'button' || control.tag === 'a' || (control.role !== null && ACTIVATES.has(control.role)));

const activation = async (page: Page, control: Control): Promise<boolean> => {
  const before = await stateOf(page, control.index, true);
  if (!before) return true;
  await page.keyboard.press('Enter');
  if (changed(before, await stateOf(page, control.index, false))) return true;
  await page.keyboard.press('Space');
  return changed(before, await stateOf(page, control.index, false));
};

const activationFaults = async (options: {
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

const stateFaults = async (page: Page, where: string, state: string, show: Show): Promise<string[]> => {
  await show(page, state);
  await page.evaluate(() => document.fonts.ready);
  const result = await audit(page, where);
  const faults = [
    ...result.faults,
    ...(await axeFaults(page, where)),
    ...(await walkFaults(page, where, result.controls)),
    ...(await activationFaults({ page, show, state, where, controls: result.controls })),
  ];
  await release(page);
  return faults;
};

/** Every state in turn, put in the room by show. */
export const a11yFaults = async (page: Page, where: string, states: string[], show: Show): Promise<string[]> => {
  const faults: string[] = [];
  await installClickProbe(page);
  for (const state of states) faults.push(...(await stateFaults(page, `${where}.${state}`, state, show)));
  return faults;
};
