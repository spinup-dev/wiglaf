// COD-11, the part that Biome and clippy can't see: the lines that a component draws, the lines of a Rust file, and a crate without limits.
// Every line counts that isn't blank, as it does for Biome.
import { parseSync, Visitor } from 'vite';
import { limitFaults } from './cargo.ts';
import { command, files, read } from './run.ts';

const LONGEST = 150;
const LONGEST_RUST = 300;
const linesIn = (text: string): number => text.split('\n').filter((line) => line.trim()).length;
type Made = { start: number; end: number };

const longIn = (path: string): string[] => {
  const text = read(path);
  const found: string[] = [];
  const look = ({ start, end }: Made): void => {
    const count = linesIn(text.slice(start, end));
    const line = text.slice(0, start).split('\n').length;
    if (count > LONGEST + 2) found.push(`${path}:${line} has a component of ${count} lines. ${LONGEST} are allowed`);
  };
  new Visitor({ FunctionDeclaration: look, FunctionExpression: look, ArrowFunctionExpression: look }).visit(
    parseSync(path, text).program,
  );
  return found;
};
const longRust = (): string[] =>
  files(/^(?!.*(^|\/)generated[/.]).*\.rs$/)
    .map((path) => ({ path, count: linesIn(read(path)) }))
    .filter(({ count }) => count > LONGEST_RUST)
    .map(({ path, count }) => `${path} has ${count} lines. ${LONGEST_RUST} are allowed`);
export const sizeFaults = (): string[] => [
  ...files(/^(apps|packages|products)\/.*(?<!\.test|\.stories)\.tsx$/).flatMap(longIn),
  ...longRust(),
  ...limitFaults(),
];

await command(
  import.meta.url,
  sizeFaults,
  'No component and no Rust file is too long, and every crate has its limits.',
);
