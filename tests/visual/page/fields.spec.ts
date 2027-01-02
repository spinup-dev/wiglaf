// The words of a field are read where the browser really sets them, and a shift in them is seen.
import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { lookFaults, PART } from '../lib/compare.ts';
import { addMeasure } from '../lib/pages.ts';

const WORDS = 'meera@lantern.example';
const BOX =
  'box-sizing: border-box; display: block; width: 320px; height: 36px; margin: 0; border: 1px solid #888; background: #fff; color: #111; font: 14px/20px monospace';
type Kind = 'value' | 'hint' | 'lines';
const field = (kind: Kind, css = ''): string => {
  if (kind === 'lines')
    return `<textarea data-part="field" style="${BOX}; resize: none; padding: 7px 14px; ${css}">${WORDS}</textarea>`;
  const words = kind === 'value' ? 'value' : 'placeholder';
  return `<input data-part="field" ${words}="${WORDS}" style="${BOX}; padding: 0 14px; ${css}">`;
};
/** As a mockup draws it: words in a box. */
const DRAWN = `<div data-part="field" style="${BOX}; padding: 0 14px; display: flex; align-items: center">${WORDS}</div>`;

const show = async (page: Page, html: string): Promise<void> => {
  await page.setContent(`<style>::placeholder { color: #111; opacity: 1 }</style><body style="margin: 20px">${html}`);
};
const open = async (page: Page): Promise<void> => {
  await addMeasure(page);
  await page.goto('about:blank');
};
const lookOf = async (page: Page, html: string) => {
  await show(page, html);
  return page.evaluate(() => window.measure.look());
};

type Node = { nodeId: number; nodeType: number; nodeValue: string; children?: Node[]; shadowRoots?: Node[] };
const nodesIn = (node: Node): Node[] => [
  node,
  ...[...(node.children ?? []), ...(node.shadowRoots ?? [])].flatMap(nodesIn),
];
/** Where Chromium itself says that the words are. No script of a page can ask that, but its debugger can. */
const placeOf = async (session: CDPSession): Promise<{ left: number; top: number }> => {
  const { root } = (await session.send('DOM.getDocument', { depth: -1, pierce: true })) as { root: Node };
  for (const { nodeId, nodeType, nodeValue } of nodesIn(root)) {
    if (nodeType !== 3 || nodeValue !== WORDS) continue;
    // A textarea has its words twice, and only the ones that are drawn have a place.
    const quads = await session.send('DOM.getContentQuads', { nodeId }).then(
      (found) => found.quads,
      () => [],
    );
    const [left, top] = quads[0] ?? [];
    if (left !== undefined && top !== undefined) return { left, top };
  }
  throw new Error('the browser draws no words in the field');
};

const KINDS: Kind[] = ['value', 'hint', 'lines'];
const STYLES = {
  'as it is': '',
  'with more room on one side': 'padding-left: 40px; border-left-width: 3px',
  'with more room below': 'padding-bottom: 4px',
  'from the right': 'text-align: right; padding-left: 40px',
  'in the middle': 'text-align: center; padding-left: 40px',
  'set in by 9 px': 'text-indent: 9px',
};
for (const kind of KINDS)
  for (const [what, css] of Object.entries(STYLES))
    test(`the ${kind} of a field, ${what}, is read where the browser draws it`, async ({ page }) => {
      await open(page);
      const session = await page.context().newCDPSession(page);
      const { things } = await lookOf(page, field(kind, css));
      const real = await placeOf(session);
      expect(Math.abs((things[0]?.left ?? 0) - real.left)).toBeLessThanOrEqual(0.6);
      expect(Math.abs((things[0]?.top ?? 0) - real.top)).toBeLessThanOrEqual(0.6);
    });

/** Each moves the words, and nothing else of the box. */
const SHIFTS = {
  '2.5 px to the right': 'padding-left: 16.5px',
  '3 px to the left': 'padding-left: 11px',
  '7 px to the left': 'padding-left: 7px',
  '3 px by setting them in': 'text-indent: 3px',
  '3 px down': 'padding-top: 10px; padding-bottom: 4px',
};
for (const kind of KINDS) {
  test(`the ${kind} of a field passes as it is drawn`, async ({ page }) => {
    await open(page);
    expect(lookFaults(await lookOf(page, DRAWN), await lookOf(page, field(kind)), PART)).toEqual([]);
  });
  for (const [what, css] of Object.entries(SHIFTS))
    test(`the ${kind} of a field fails ${what}`, async ({ page }) => {
      await open(page);
      const faults = lookFaults(await lookOf(page, DRAWN), await lookOf(page, field(kind, css)), PART);
      expect(faults).toContainEqual(expect.stringContaining('its place'));
    });
}

const ENDS = 2 * 14 + 2;
for (const [what, room, isCut] of [
  ['5 px to spare', 5, false],
  ['no px to spare', 0, false],
  ['5 px too few', -5, true],
] as const)
  test(`words with ${what} are ${isCut ? 'cut' : 'not cut'}`, async ({ page }) => {
    await open(page);
    const { things } = await lookOf(page, field('value'));
    const width = Math.ceil(things[0]?.width ?? 0) + ENDS + room;
    await show(page, field('value', `width: ${width}px`));
    expect(await page.evaluate(() => window.measure.cutWords().length)).toBe(isCut ? 1 : 0);
  });
