import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const HERE = join(import.meta.dirname, '../../..');
/** What the rules of F05 read: the path of each file from the top of the repo, and its text. */
export type Files = Record<string, string>;
/** Each fault is a line that begins with the place, such as "apps/web/src/bar.tsx:12", and then says what's wrong. A line of code gives one fault, however much is wrong in it. */
export type Look = (files: Files) => string[];

const DESIGN = 'tools/repo/design.ts';
/** One of the four functions in tools/repo/design.ts. Until the builder of F05 wrote it, whoever asks for it hears "not built". */
export const lookWith =
  (name: 'movementFaults' | 'styleFaults' | 'iconFaults' | 'brandFaults') =>
  async (files: Files): Promise<string[]> => {
    const path = join(HERE, DESIGN);
    if (!existsSync(path)) throw new Error(`not built: F05. There is no ${DESIGN}`);
    const found = ((await import(/* @vite-ignore */ pathToFileURL(path).href)) as Record<string, Look>)[name];
    if (typeof found !== 'function') throw new Error(`not built: F05. ${DESIGN} gives no ${name}`);
    return found(files);
  };

/** The files of this repo itself that git knows and that lie in one of these places. */
export const filesIn = (...places: string[]): Files =>
  Object.fromEntries(
    execFileSync('git', ['ls-files', '--', ...places], { cwd: HERE, encoding: 'utf8', maxBuffer: 1e9 })
      .split('\n')
      .filter((path) => /\.(tsx?|mts|mjs|js|css|html|json|rs|toml|sql|ya?ml|example)$/.test(path))
      .filter((path) => existsSync(join(HERE, path)))
      .map((path) => [path, readFileSync(join(HERE, path), 'utf8')]),
  );

/** A planted line stands on the third line of a file with nothing else in it, whatever language that is. */
export const LINE = 3;
export const fileWith = (line: string): string => `\n\n${line}\n`;
