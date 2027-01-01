// Right code that tools/repo/design.ts refuses, and things on the drawings that it leaves no way to write.
import { describe, expect, it } from 'vitest';
import { lookWith } from '../built.ts';
import { textOf } from './made.ts';

const styleFaults = lookWith('styleFaults');
const WEB = 'packages/blocks/tasks/web/row.tsx';

describe('VIS-2 lets through', () => {
  const HONEST: [string, string][] = [
    [
      "the example of packages/brand's README",
      "export const scout = figure({ trade: 'web', size: 40, theme: 'dark', look: [0, -3] });",
    ],
    ['the hours of a day', 'export const day = { start: 9, end: 18 };'],
    ['a sign by its number', 'export const Row = () => <p>Wait&#8230;</p>;'],
    ['a place on another page', 'export const Row = () => <a href="/tasks#add">Add</a>;'],
    [
      'a private field whose name could be a color',
      'export class Live { #feed = new Set<string>(); size = () => this.#feed.size; }',
    ],
  ];
  it.each(HONEST)('%s', async (_, line) => {
    expect(await styleFaults({ [WEB]: `${line}\n` })).toEqual([]);
  });
});

describe('what the spec asks for can be written', () => {
  // SPEC 14.1: "Picked and open are an ink line of 1.5 px". Chip, Panel, Field, Picker, Check and Step have one. Tailwind knows no border-1.5,
  // tokens.json has no such line, and border-[1.5px], which look.mjs prints, is refused.
  it('a line of 1.5 px', async () => {
    const faults = await styleFaults({
      [WEB]: 'export const Row = () => <p className="border-[1.5px] border-ink" />;\n',
    });
    const hasName = /1\.5px/.test(textOf('packages/tokens/web.css'));
    expect(faults.length === 0 || hasName).toBe(true);
  });
  // SPEC 14.2: under 1,190 px the side panel goes under, under 760 px it's the layout of the phone. No variable works in a @media.
  it('the two widths where the page changes', async () => {
    const faults = await styleFaults({
      'apps/web/src/app.css': '@media (max-width: 1190px) {\n  .side {\n    display: none;\n  }\n}\n',
    });
    const hasName = /1190px/.test(textOf('packages/tokens/web.css')) && /760px/.test(textOf('packages/tokens/web.css'));
    expect(faults.length === 0 || hasName).toBe(true);
  });
});
