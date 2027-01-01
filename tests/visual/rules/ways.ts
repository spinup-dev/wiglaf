// NAV-1: every screen can be reached and left, and the links on the mockups say the same as the two tables in the spec.
type Link = { from: string; to: string };
type Shown = { id: string };

type Row = { from: string[]; to: string[] };
const words = (cell = ''): string[] => cell.match(/\w+/g) ?? [];
const rowsOf = (tables: string): Row[] =>
  tables
    .split('\n')
    .filter((line) => line.startsWith('|') && !/^\|\s*(?:From|---)/.test(line))
    .map((line) => line.split('|'))
    .map((cells) => ({ from: words(cells[1]), to: words(cells.at(-2)) }));
/** Only a name with a second capital, such as TasksNext, can be told from an ordinary word. */
const isSurelyAName = (word: string): boolean => /^[A-Z][a-z]+(?:[A-Z]\w*)+$/.test(word);

export const wayFaults = (screens: Shown[], links: Link[], tables: string): string[] => {
  const ids = new Set(screens.map((screen) => screen.id));
  const rows = rowsOf(tables);
  const reached = new Set(rows.flatMap((row) => row.to));
  const left = new Set([
    ...rows.flatMap((row) => row.from),
    ...links.filter((link) => link.from !== link.to && ids.has(link.to)).map((link) => link.from),
  ]);
  const wrongLinks = links
    .filter(({ from, to }) => !ids.has(from) || !ids.has(to))
    .map(({ from, to }) => `The link on ${from} leads to ${to}, and one of them isn't in screens.json`);
  const wrongNames = rows
    .flatMap((row) => [...row.from, ...row.to])
    .filter((word) => isSurelyAName(word) && !ids.has(word))
    .map((word) => `The tables name ${word}, which isn't in screens.json`);
  return [
    ...new Set([...wrongLinks, ...wrongNames]),
    ...[...ids].filter((id) => !reached.has(id)).map((id) => `${id} has no way in: no row leads to it`),
    ...[...ids].filter((id) => !left.has(id)).map((id) => `${id} has no way out: no row and no link starts there`),
  ];
};
