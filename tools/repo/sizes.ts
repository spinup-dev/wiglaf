// COD-11, the part that Biome can't see: it doesn't count the lines that a component draws. Here every line counts that isn't blank.
import { parseSync, Visitor } from 'vite';
import { command, files, read } from './run.ts';

const LONGEST = 150;
type Made = { start: number; end: number };

const longIn = (path: string): string[] => {
  const text = read(path);
  const found: string[] = [];
  const look = ({ start, end }: Made): void => {
    const count = text
      .slice(start, end)
      .split('\n')
      .filter((line) => line.trim()).length;
    const line = text.slice(0, start).split('\n').length;
    if (count > LONGEST + 2) found.push(`${path}:${line} has a component of ${count} lines. ${LONGEST} are allowed`);
  };
  new Visitor({ FunctionDeclaration: look, FunctionExpression: look, ArrowFunctionExpression: look }).visit(
    parseSync(path, text).program,
  );
  return found;
};
export const sizeFaults = (): string[] =>
  files(/^(apps|packages|products)\/.*(?<!\.test|\.stories)\.tsx$/).flatMap(longIn);

await command(import.meta.url, sizeFaults, 'No component is too long.');
