// VIS-12: every page has a mockup or names the nearest one.
//
// The function to build, in tests/visual/rules/pages.ts:
//   pageFaults(pages: { block: string; path: string }[], screens, table: string): string[]
// - pages    every entry of `pages` in every manifest, with the id of its block.
// - screens  the list of design/screens.json. Only `id` and `route` are read.
// - table    the Markdown table in SPEC.md under "Pages without a mockup of their own", with its head: | Page | Nearest |.
// A page is fine when one of these holds:
// - Its path is the route of a screen. Of a route only the address counts: no "?show=up_next", no "(tabs)/", no ", offline". A phone's route has no "/" in front.
//   A part with a name of its own, ":slug" in a manifest, stands for any one part of a route, which writes it as a word, as ":hand" or as "[slug]".
//   The other way round doesn't hold: a fixed part of a path needs the same fixed part in the route.
// - The last fixed part of its path is a whole word in the first column of the table, in any case of letters: "/help" and "Help pages", "/computers/:hand/files" and "A computer's Files".
// Each row of the table has to name at least one screen that exists as its nearest. Each fault is a line that names the block and the path, or the row.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { built, HERE } from './built.ts';

type Page = { block: string; path: string };
type Shown = { id: string; route: string };
type PageFaults = (pages: Page[], screens: Shown[], table: string) => string[];
const pageFaults = async (...args: Parameters<PageFaults>): Promise<string[]> =>
  (await built<PageFaults>('tests/visual/rules/pages.ts', 'pageFaults'))(...args);

const SCREENS: Shown[] = [
  { id: 'Main', route: '/' },
  { id: 'Tasks', route: '/tasks' },
  { id: 'TasksNext', route: '/tasks?show=up_next' },
  { id: 'Task', route: '/tasks/find-5-photographers' },
  { id: 'Code', route: '/tasks/fix-sign-up-form/code' },
  { id: 'Computer', route: '/computers/:hand' },
  { id: 'ComputerTerminal', route: '/computers/:hand/terminal' },
  { id: 'PhoneToday', route: '(tabs)/today' },
  { id: 'PhoneOffline', route: '(tabs)/inbox, offline' },
  { id: 'PhoneApproval', route: 'approval/badges' },
  { id: 'PhoneBrief', route: 'brief/[day]' },
];
const TABLE = [
  '| Page | Nearest |',
  '| --- | --- |',
  "| A computer's Files on the web | ComputerTerminal |",
  '| Help pages, and the privacy, terms and security pages | Main |',
  '| A call with Wiglaf on the web | PhoneToday, in the panel |',
].join('\n');
const one = (path: string, table = TABLE): Promise<string[]> => pageFaults([{ block: 'sample', path }], SCREENS, table);

const SPEC = readFileSync(join(HERE, 'SPEC.md'), 'utf8');
/** The rows right under the line that speaks of them. */
const realTable = (): string => {
  const [, after = ''] = SPEC.split('**Pages without a mockup of their own**');
  return /(?:^\|.*\n)+/m.exec(after)?.[0] ?? '';
};
const realScreens = (): Shown[] =>
  (JSON.parse(readFileSync(join(HERE, 'design/screens.json'), 'utf8')) as { screens: Shown[] }).screens;
/** Every manifest that is in the repo by now, whatever name it exports. */
const realPages = async (): Promise<Page[]> => {
  const files = Object.values(import.meta.glob<Record<string, unknown>>('../../../packages/blocks/*/manifest.ts'));
  const all = (await Promise.all(files.map((load) => load()))).flatMap((file) => Object.values(file));
  return all
    .filter((value) => typeof value === 'object' && value !== null && 'pages' in value && 'id' in value)
    .map((value) => value as { id: string; pages: { path: string }[] })
    .flatMap(({ id, pages }) => pages.map(({ path }) => ({ block: id, path })));
};

describe('VIS-12', () => {
  it('finds nothing on the real pages, screens and table', async () => {
    const table = realTable();
    expect(table.split('\n').length).toBeGreaterThan(10);
    expect(await pageFaults(await realPages(), realScreens(), table)).toEqual([]);
  });

  it.each([
    ['the same address', '/tasks'],
    ['the first page', '/'],
    ['one part with a name of its own', '/tasks/:task'],
    ['a name in the middle', '/tasks/:task/code'],
    ['another name for the same part', '/computers/:computer/terminal'],
    ['a tab of the phone', '/today'],
    ['a route that also says how the phone is', '/inbox'],
    ['a page that only the phone has', '/approval/:id'],
    ['a name that the phone writes in square brackets', '/brief/:date'],
  ])('lets a page through that has a mockup: %s', async (_, path) => {
    expect(await one(path)).toEqual([]);
  });
  it.each([
    ['by its last part', '/computers/:hand/files'],
    ['as the first word', '/help'],
    ['as a later word', '/legal/terms'],
    ['with a name of its own behind it', '/call/:person'],
  ])('lets a page through that the table names %s', async (_, path) => {
    expect(await one(path)).toEqual([]);
  });

  it.each([
    ['a page that nobody drew', '/wishes'],
    ['one part too many', '/tasks/:task/code/lines'],
    ['one part too few', '/computers'],
    ['a fixed part where the mockup shows a name', '/computers/shared'],
    ['another fixed part at the end', '/tasks/:task/notes'],
    ['half a word of the table', '/helper'],
    ['a word that only stands under Nearest', '/panel'],
    ['a word that is only in its first part', '/help/wishes'],
  ])('finds %s', async (_, path) => {
    const faults = await one(path);
    expect(faults).toHaveLength(1);
    expect(faults[0]).toContain('sample');
    expect(faults[0]).toContain(path);
  });
  it('names each page that has none, and only those', async () => {
    const pages = ['/tasks', '/wishes', '/help', '/dreams'].map((path, i) => ({ block: `block-${i}`, path }));
    const faults = await pageFaults(pages, SCREENS, TABLE);
    expect(faults).toHaveLength(2);
    expect(faults[0]).toMatch(/block-1.*\/wishes/);
    expect(faults[1]).toMatch(/block-3.*\/dreams/);
  });
  it.each([
    ['nothing', ' '],
    ['a screen that is not there', 'Wishes'],
    ['a screen whose name only begins the same', 'Task list'],
  ])('finds a row of the table whose nearest is %s', async (what, nearest) => {
    const screens = SCREENS.filter((screen) => what === 'nothing' || screen.id !== 'Task');
    const faults = await pageFaults([], screens, `${TABLE}\n| The staff desk | ${nearest} |`);
    expect(faults).toEqual([expect.stringContaining('The staff desk')]);
  });
  it('has nothing to say about no pages at all', async () => {
    expect(await pageFaults([], SCREENS, TABLE)).toEqual([]);
  });
});
