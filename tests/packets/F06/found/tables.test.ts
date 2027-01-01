// VIS-12: rowsOf in tests/visual/rules/pages.ts leaves out every line that begins with "| Page", to skip the head. A row about "Pages made by a plugin" goes with it.
import { describe, expect, it } from 'vitest';
import { pageFaults } from '../../../visual/rules/pages.ts';

const SCREENS = [{ id: 'Main', route: '/' }];
const tableOf = (row: string): string => `| Page | Nearest |\n| --- | --- |\n| Help | Main |\n${row}`;
describe('a row that begins with the word Page', () => {
  it('names the nearest for its page, as any other row', () => {
    expect(
      pageFaults([{ block: 'sample', path: '/plugin' }], SCREENS, tableOf('| Pages of a plugin | Main |')),
    ).toEqual([]);
  });
  it('is found when it names no screen', () => {
    expect(pageFaults([], SCREENS, tableOf('| Pages of a plugin | Nowhere |'))).toHaveLength(1);
  });
});
