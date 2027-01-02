// The phone's table: what fits, what waits, and what sorting says.
import { expect, it } from 'vitest';
import { classesOf, heard, sizeIn, styleOf, textOf, under } from './read.ts';
import { pressHeight } from './room.ts';
import { type Host, Stage } from './stage.ts';

/** A phone of 390 with the 16 of a page on each side. */
const WIDTH = 358;
const column = (id: string, kind = 'quiet') => ({ id, label: id, kind });
const COLUMNS = [column('Who', 'primary'), column('Worth', 'money'), column('Stage'), column('Owner'), column('Due')];
const ROWS = [
  { id: '1', cells: { Who: 'LightHouse Audio', Worth: '₹98,000', Stage: 'Won', Owner: 'Asha', Due: 'Friday' } },
];

const table = async (props: Record<string, unknown>): Promise<Stage> =>
  (await Stage.with()).show('table.tsx', 'Table', { columns: COLUMNS.slice(0, 2), rows: ROWS, ...props });

/** What a line of cells leaves for its first one, once the others, the gaps and the padding have theirs. */
const leftForFirst = (line: Host): number => {
  const cells = line.kids as Host[];
  const others = cells.slice(1).reduce((sum, cell) => sum + (sizeIn(cell, 'w') ?? 0), 0);
  return WIDTH - 2 * (sizeIn(line, 'px') ?? 0) - (cells.length - 1) * (sizeIn(line, 'gap') ?? 0) - others;
};

it('leaves the last columns out, so the first one can still be read', async () => {
  const stage = await table({ columns: COLUMNS });
  expect(leftForFirst(stage.the('table-row-1'))).toBeGreaterThanOrEqual(100);
});

it('lets its grey shapes get lighter and darker while it loads', async () => {
  const stage = await table({ rows: [], isLoading: true });
  const look = (): string => JSON.stringify(stage.hosts.map(styleOf));
  const first = look();
  stage.pass(350);
  expect(look(), 'nothing in it moves').not.toBe(first);
});

it('tells a screen reader which column it is sorted by, and which way', async () => {
  const headOf = async (direction: string): Promise<string> => {
    const stage = await table({ onSort: () => undefined, sort: { columnId: 'Worth', direction } });
    const head = stage.hosts.find((host) => host.props.accessibilityRole === 'button' && textOf(host) === 'Worth');
    return heard(head as Host);
  };
  expect(await headOf('asc')).not.toBe(await headOf('desc'));
});

it('has headings that are easy to hit', async () => {
  const stage = await table({ onSort: () => undefined });
  const heads = stage.hosts.filter(
    (host) => host.type === 'Pressable' && !/^table-row/.test(String(host.props.testID)),
  );
  expect(heads.map(textOf)).toEqual(['Who', 'Worth']);
  expect(
    heads.map(pressHeight).every((height) => height >= 44),
    heads.map(pressHeight).join(),
  ).toBe(true);
});

it('keeps each heading above its own column', async () => {
  for (const columns of [COLUMNS.slice(0, 2), COLUMNS.slice(0, 2).reverse()]) {
    const stage = await table({ columns, onSort: () => undefined });
    const row = stage.the('table-row-1');
    const head = (row.parent as Host).kids[0] as Host;
    const widths = (line: Host): string[] =>
      (line.kids as Host[]).map((cell) =>
        classesOf(cell)
          .filter((one) => /^(w-\d+|flex-1)$/.test(one))
          .join(),
      );
    expect(widths(head)).toEqual(widths(row));
    expect(under(head).length).toBeGreaterThan(0);
  }
});
