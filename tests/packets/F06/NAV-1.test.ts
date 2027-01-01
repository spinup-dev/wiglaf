// NAV-1: every mockup can be reached and left.
//
// The function to build, in tests/visual/rules/ways.ts:
//   wayFaults(screens, links: { from: string; to: string }[], tables: string): string[]
// - screens  the list of design/screens.json. Only `id` is read.
// - links    one for each link on a mockup. They are marked as plain links: <a href="Tasks.html">, also with data-part or style before the href.
//            `from` is the id of the mockup that holds it, `to` the file it leads to without ".html". Both are ids of screens.json.
// - tables   the two tables of SPEC.md 14.3, Web and Phone, as Markdown: | From | Press | To |. A cell holds ids among ordinary words, and an id counts only as a whole word.
// The faults, each a line that names the screens it's about:
// - A link leads to, or comes from, something that isn't in screens.json.
// - The tables name a screen that isn't there. Only a name with a second capital in it, such as TasksNext, can be told from an ordinary word.
// - A screen has no way in: no row has it under To. That holds also when a link leads to it, for then the mockups and the tables don't say the same.
// - A screen has no way out: it stands in no row under From, and no link on its mockup leads to another screen. A row for "Any page" isn't enough, since it would hide every gap.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { built, HERE } from './built.ts';

type Link = { from: string; to: string };
type Shown = { id: string };
type WayFaults = (screens: Shown[], links: Link[], tables: string) => string[];
const wayFaults = async (...args: Parameters<WayFaults>): Promise<string[]> =>
  (await built<WayFaults>('tests/visual/rules/ways.ts', 'wayFaults'))(...args);

const HEAD = '| From | Press | To |\n| --- | --- | --- |';
const tableOf = (...rows: string[]): string => [HEAD, ...rows].join('\n');
const screensOf = (...ids: string[]): Shown[] => ids.map((id) => ({ id }));

/** Four screens, and everything is right. */
const SCREENS = screensOf('Main', 'Tasks', 'Task', 'TasksNext');
const ROWS = [
  '| Any page | The mark, or Today | Main |',
  '| The left bar | Tasks | Tasks |',
  "| Tasks | A row's full page | Task, or its panel |",
  '| Tasks | Up next | TasksNext |',
];
const LINKS: Link[] = [
  { from: 'Main', to: 'Tasks' },
  { from: 'Tasks', to: 'Main' },
  { from: 'Tasks', to: 'Task' },
  { from: 'Task', to: 'Tasks' },
  { from: 'TasksNext', to: 'Task' },
];

const SPEC = readFileSync(join(HERE, 'SPEC.md'), 'utf8');
const realTables = (): string => {
  const [, after = ''] = SPEC.split('## 14.3 Every screen');
  const [tables = ''] = after.split('**What "..." holds.**');
  return tables;
};
const realLinks = (): Link[] =>
  ['web', 'phone'].flatMap((on) =>
    ['dark', 'light'].flatMap((theme) => {
      const folder = join(HERE, 'design/screens', on, theme);
      return readdirSync(folder)
        .filter((file) => file.endsWith('.html'))
        .flatMap((file) =>
          [...readFileSync(join(folder, file), 'utf8').matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)].map((found) => ({
            from: file.replace(/\.html$/, ''),
            to: (found[1] ?? '').replace(/\.html$/, ''),
          })),
        );
    }),
  );
const realScreens = (): Shown[] =>
  (JSON.parse(readFileSync(join(HERE, 'design/screens.json'), 'utf8')) as { screens: Shown[] }).screens;

describe('NAV-1', () => {
  it('finds nothing on the real mockups and tables', async () => {
    const links = realLinks();
    expect(links.length).toBeGreaterThan(1000);
    expect(realTables()).toContain('| PhoneMenu | Each line |');
    expect(await wayFaults(realScreens(), links, realTables())).toEqual([]);
  });
  it('finds nothing when each screen has a way in and a way out', async () => {
    expect(await wayFaults(SCREENS, LINKS, tableOf(...ROWS))).toEqual([]);
  });
  it('reads both tables', async () => {
    const tables = `**Web**\n\n${tableOf(...ROWS.slice(0, 2))}\n\n**Phone**\n\n${tableOf(...ROWS.slice(2))}\n\nSome words after it.`;
    expect(await wayFaults(SCREENS, LINKS, tables)).toEqual([]);
  });

  it('finds a screen that nothing leads to', async () => {
    const links = [...LINKS, { from: 'Brief', to: 'Main' }];
    expect(await wayFaults([...SCREENS, { id: 'Brief' }], links, tableOf(...ROWS))).toEqual([
      expect.stringMatching(/Brief.*no way in/),
    ]);
  });
  it('finds a screen that the mockups lead to and the tables do not', async () => {
    const links = [...LINKS, { from: 'Main', to: 'Brief' }, { from: 'Brief', to: 'Main' }];
    expect(await wayFaults([...SCREENS, { id: 'Brief' }], links, tableOf(...ROWS))).toEqual([
      expect.stringMatching(/Brief.*no way in/),
    ]);
  });
  it('finds a screen that nothing leads away from', async () => {
    const links = LINKS.filter((link) => link.from !== 'Task');
    expect(await wayFaults(SCREENS, links, tableOf(...ROWS))).toEqual([expect.stringMatching(/\bTask\b.*no way out/)]);
  });
  it("doesn't take a link to itself for a way out", async () => {
    const links = [...LINKS.filter((link) => link.from !== 'Task'), { from: 'Task', to: 'Task' }];
    expect(await wayFaults(SCREENS, links, tableOf(...ROWS))).toEqual([expect.stringMatching(/\bTask\b.*no way out/)]);
  });
  it('takes a row of the table for a way out, when the mockup has no link', async () => {
    const links = LINKS.filter((link) => link.from !== 'Task');
    const rows = [...ROWS, '| Task | Take control, then Hand back | Tasks |'];
    expect(await wayFaults(SCREENS, links, tableOf(...rows))).toEqual([]);
  });
  it("doesn't find Task in the word Tasks, or in TasksNext", async () => {
    const rows = ROWS.filter((row) => !row.includes('| Task, or its panel |'));
    expect(await wayFaults(SCREENS, LINKS, tableOf(...rows))).toEqual([expect.stringMatching(/\bTask\b.*no way in/)]);
  });
  it("doesn't take what stands under Press for a way", async () => {
    const rows = [...ROWS.slice(0, 3), '| Tasks | TasksNext | The same page |'];
    expect(await wayFaults(SCREENS, LINKS, tableOf(...rows))).toEqual([expect.stringMatching(/TasksNext.*no way in/)]);
  });
  it.each([
    ['leads to', { from: 'Main', to: 'Tasks.dc' }, /Main.*Tasks\.dc/],
    ['comes from', { from: 'Old', to: 'Main' }, /Old.*Main/],
  ])('finds a link that %s a screen that is not there', async (_, link, says) => {
    expect(await wayFaults(SCREENS, [...LINKS, link], tableOf(...ROWS))).toEqual([expect.stringMatching(says)]);
  });
  it('says the same wrong link only once, though both themes have it', async () => {
    const wrong = { from: 'Main', to: 'Gone' };
    expect(await wayFaults(SCREENS, [...LINKS, wrong, wrong], tableOf(...ROWS))).toHaveLength(1);
  });
  it.each([
    ['To', '| Main | The morning line | MainBrief |'],
    ['From', '| MainBrief | The first line | Main |'],
  ])('finds a screen under %s that is not there', async (_, row) => {
    expect(await wayFaults(SCREENS, LINKS, tableOf(...ROWS, row))).toEqual([expect.stringContaining('MainBrief')]);
  });
});
