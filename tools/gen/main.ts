// pnpm gen           makes every file that's put together from many folders, so nobody edits a shared list
// pnpm gen --check   fails when one of them is old
// A package that makes something for others has a gen.ts with: export const make: Maker
import { lstatSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files, isStarted, ROOT, read, there } from '../repo/run.ts';
import type { Made, Maker } from './made.ts';
import { crateMembers, settings, testPackage, upstream } from './shared.ts';

// The shared package index has a single writer, like every output checked by madeFiles.
const allowed = (maker: string, output: string): boolean => {
  if (normalize(output) !== output || output.includes('\\')) return false;
  if (maker === 'packages/tokens/gen.ts' && output === 'design/tokens.css') return true;
  if (maker === 'packages/protocol/gen.ts' && output === 'crates/core/src/generated.rs') return true;
  if (output === 'packages/generated.ts') return maker.startsWith('packages/');
  return (
    output.startsWith(`${dirname(maker)}/`) &&
    /(^|\/)generated(\/|\.)|^packages\/tokens\/(web|phone)\.css$/.test(output)
  );
};

const checkPath = (path: string): void => {
  let at = ROOT;
  for (const part of path.split('/')) {
    at = join(at, part);
    if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${path} goes through a link`);
  }
};

const fromPackages = async (): Promise<Made[]> => {
  const found = files(/^(packages|apps|services)\/(?:[^/]+\/){1,2}gen\.ts$/);
  return Promise.all(
    found.map(async (path) => {
      const { make } = (await import(pathToFileURL(join(ROOT, path)).href)) as { make: Maker };
      const made = await make();
      for (const output of Object.keys(made)) {
        if (!allowed(path, output)) throw new Error(`${path} may not make ${output}`);
      }
      return made;
    }),
  );
};

export const madeFiles = async (): Promise<Made> => {
  const all = [testPackage(), crateMembers(), settings(), upstream(), ...(await fromPackages())];
  const made: Made = {};
  for (const [path, body] of all.flatMap((one) => Object.entries(one))) {
    checkPath(path);
    if (path in made) throw new Error(`Two makers write ${path}`);
    made[path] = body;
  }
  return made;
};

const oldFiles = (made: Made): [string, string][] =>
  Object.entries(made).filter(([path, body]) => !there(path) || read(path) !== body);
const write = (made: Made): string[] =>
  oldFiles(made).map(([path, body]) => {
    mkdirSync(dirname(join(ROOT, path)), { recursive: true });
    writeFileSync(join(ROOT, path), body);
    return path;
  });
/** Makes every old file anew, and says which. */
export const makeAll = async (): Promise<string[]> => write(await madeFiles());

const main = async () => {
  const made = await madeFiles();
  if (process.argv.includes('--list')) {
    process.stdout.write(JSON.stringify(Object.keys(made)));
    return;
  }
  if (!process.argv.includes('--check')) {
    const fresh = write(made);
    process.stdout.write(fresh.length ? `${fresh.map((path) => `made ${path}`).join('\n')}\n` : 'Nothing was old.\n');
    return;
  }
  const old = oldFiles(made);
  process.stdout.write(
    old.length
      ? `NO\n- ${old.map(([path]) => `${path} is old. Run pnpm gen`).join('\n- ')}\n`
      : `${Object.keys(made).length} made files, all new.\n`,
  );
  process.exitCode = old.length ? 1 : 0;
};
if (isStarted(import.meta.url)) await main();
