// SHP-3: nothing the server starts ever reaches React. It follows every import that is there at run time the way the bundler does:
// through made files, through other people's packages, and through the import that a tag in a .tsx file adds by itself.
import { realpathSync } from 'node:fs';
import { relative } from 'node:path';
import type { Plugin } from 'vite';
import { files, ROOT } from './run.ts';

const STARTS = /^(services\/|packages\/protocol\/).*(?<!\.test|\.config|\.d)\.(?:tsx?|mts|mjs|js)$/;
const REACT = /(^|\/)node_modules\/(react|react-dom|react-native)\//;
/** Files that aren't JavaScript: a program in machine code, WebAssembly, a picture. Nothing behind them is an import. */
const NO_CODE = /\.(node|wasm|css|svg|png|sql|md|txt|html)$/;

/** From each start along its imports. One fault for each file that brings React in, with the longest way there. */
export const waysToReact = (next: Map<string, string[]>, starts: string[]): string[] => {
  const walk = (at: string, way: string[], seen: Set<string>): string[] | undefined => {
    if (REACT.test(at)) return [...way, at];
    if (seen.has(at)) return undefined;
    seen.add(at);
    for (const to of next.get(at) ?? []) {
      const found = walk(to, [...way, at], seen);
      if (found) return found;
    }
    return undefined;
  };
  const ways = new Map<string, string[]>();
  for (const way of starts.flatMap((start) => [walk(start, [], new Set()) ?? []])) {
    const last = way.at(-2);
    if (last && way.length > (ways.get(last)?.length ?? 0)) ways.set(last, way);
  }
  return [...ways.values()].map((way) => way.join(' > '));
};

const collector = (next: Map<string, string[]>): Plugin => {
  const home = realpathSync(ROOT);
  const short = (id: string) => {
    const clean = id.replace(/^\0/, '').split('?')[0] ?? id;
    const path = clean.startsWith(`${ROOT}/`) ? `${home}/${clean.slice(ROOT.length + 1)}` : clean;
    return relative(home, path);
  };
  return {
    name: 'imports',
    enforce: 'pre',
    /** A package that isn't installed still counts, under the name it would have. */
    async resolveId(source, importer, options) {
      const found = await this.resolve(source, importer, { ...options, skipSelf: true }).catch(() => null);
      return found ?? { id: `${ROOT}/node_modules/${source}`, external: true };
    },
    load: (id) => (NO_CODE.test(id) ? 'export default ""' : undefined),
    buildEnd() {
      for (const id of this.getModuleIds()) {
        const info = this.getModuleInfo(id);
        next.set(short(id), [...(info?.importedIds ?? []), ...(info?.dynamicallyImportedIds ?? [])].map(short));
      }
    },
  };
};

export const serverFaults = async (): Promise<string[]> => {
  const starts = files(STARTS);
  if (!starts.length) return [];
  const { build } = await import('vite');
  const next = new Map<string, string[]>();
  try {
    await build({
      root: ROOT,
      configFile: false,
      logLevel: 'silent',
      plugins: [collector(next)],
      oxc: { jsx: { runtime: 'automatic', development: false } },
      ssr: { noExternal: true },
      build: {
        ssr: true,
        write: false,
        minify: false,
        rolldownOptions: { input: starts.map((s) => `${ROOT}/${s}`), shimMissingExports: true },
      },
    });
  } catch (error) {
    return [`The server's imports can't be followed: ${String(error).slice(0, 1500)}`];
  }
  return waysToReact(next, starts).map((way) => `The server reaches React: ${way}`);
};
