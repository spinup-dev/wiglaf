// pnpm gen           makes every file that's put together from many folders, so nobody edits a shared list
// pnpm gen --check   fails when one of them is old
// A package that makes something for others has a gen.ts with: export const make: Maker
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { files, ROOT, read, there } from '../repo/run.ts';
import type { Made, Maker } from './made.ts';
import { crateMembers, settings, testPackage, upstream } from './shared.ts';

const fromPackages = async (): Promise<Made[]> => {
  const found = files(/^(packages|apps|services)\/(?:[^/]+\/){1,2}gen\.ts$/);
  const makers = await Promise.all(
    found.map(async (path) => ((await import(pathToFileURL(join(ROOT, path)).href)) as { make: Maker }).make),
  );
  return Promise.all(makers.map((make) => make()));
};

export const madeFiles = async (): Promise<Made> => {
  const all = [testPackage(), crateMembers(), settings(), upstream(), ...(await fromPackages())];
  const made: Made = {};
  for (const [path, body] of all.flatMap((one) => Object.entries(one))) {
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
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
