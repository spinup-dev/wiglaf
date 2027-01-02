// VIS-12: every page of a block has a mockup, or stands in the table of pages that name the nearest one.
type Page = { block: string; path: string };
type Shown = { id: string; route: string };

/** '/tasks?show=up_next' and '(tabs)/inbox, offline' are about the address before those words. */
const partsOf = (route: string): string[] =>
  (route.split(/[?,]/)[0] ?? '')
    .replace(/\([^)]*\)/g, '')
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean);
/** ':task' in a manifest stands for whatever the mockup shows there. */
const isShown = (path: string, route: string): boolean => {
  const [wanted, drawn] = [partsOf(path), partsOf(route)];
  return wanted.length === drawn.length && wanted.every((part, i) => part.startsWith(':') || part === drawn[i]);
};
const wordsOf = (text: string): Set<string> => new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);

type Row = { page: string; nearest: string };
const rowsOf = (table: string): Row[] =>
  table
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*(?:Page\s*\|\s*Nearest\s*\||---)/.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .map(([, page = '', nearest = '']) => ({ page, nearest }));
const isNamed = (path: string, rows: Row[]): boolean => {
  const last = partsOf(path)
    .filter((part) => !part.startsWith(':'))
    .at(-1);
  return last !== undefined && rows.some((row) => wordsOf(row.page).has(last.toLowerCase()));
};
const namesScreen = (text: string, screens: Shown[]): boolean => {
  const words = new Set(text.match(/\w+/g) ?? []);
  return screens.some((screen) => words.has(screen.id));
};

export const pageFaults = (pages: Page[], screens: Shown[], table: string): string[] => {
  const rows = rowsOf(table);
  return [
    ...pages
      .filter(({ path }) => !screens.some((screen) => isShown(path, screen.route)) && !isNamed(path, rows))
      .map(({ block, path }) => `${block}: the page ${path} has no mockup, and the table names no nearest one`),
    ...rows
      .filter((row) => !namesScreen(row.nearest, screens))
      .map((row) => `The row "${row.page}" names no screen that exists as its nearest`),
  ];
};
