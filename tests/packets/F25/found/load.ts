// Loads the phone parts' own files in Node, with stand-ins for the packages that need a phone.
// React Native itself is Flow and native code, which neither Node nor Vite can run.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { transformWithOxc } from 'vite';

export const ROOT = join(import.meta.dirname, '../../../..');
export const SURFACES = join(ROOT, 'packages/ui-mobile/surfaces');
export type Exports = Record<string, unknown>;

/** `a, b as c` of an import, as the left side of `const { a, b: c } =`. */
const fieldsOf = (names: string): string => names.replaceAll(/(\w+)\s+as\s+(\w+)/g, '$1: $2');

/** Turns the imports and exports that stand at the start of a line into calls a function body can make. */
const toBody = (code: string): string => {
  const names: string[] = [];
  const body = code
    .replaceAll(
      /^import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s+["']([^"']+)["'];?/gm,
      (_all, one, many, from) => {
        const whole = `need(${JSON.stringify(from)})`;
        const first = one ? `const ${one} = ${whole}.default ?? ${whole};` : '';
        return many ? `${first} const { ${fieldsOf(many)} } = ${whole};` : first;
      },
    )
    .replaceAll(/^import\s+\*\s+as\s+(\w+)\s+from\s+["']([^"']+)["'];?/gm, 'const $1 = need("$2");')
    .replaceAll(/^export\s+(const|let|function|class)\s+(\w+)/gm, (_all, kind: string, name: string) => {
      names.push(name);
      return `${kind} ${name}`;
    });
  return `${body}\n${names.map((name) => `out.${name} = ${name};`).join('\n')}`;
};

const bodies = async (): Promise<Map<string, string>> => {
  const files = readdirSync(SURFACES).filter((name) => /\.tsx?$/.test(name) && !/\.test\.|^index\./.test(name));
  const made = files.map(async (name) => {
    const source = readFileSync(join(SURFACES, name), 'utf8');
    const { code } = await transformWithOxc(source, join(SURFACES, name), { jsx: { runtime: 'automatic' } });
    return [name, toBody(code)] as const;
  });
  return new Map(await Promise.all(made));
};

let read: Promise<Map<string, string>> | undefined;

/** Gives a loader for the files of packages/ui-mobile/surfaces. Each one starts with fresh modules. */
export const openSurfaces = async (
  packages: (name: string) => unknown,
  globals: Exports,
): Promise<(file: string) => Exports> => {
  read ??= bodies();
  const code = await read;
  const done = new Map<string, Exports>();
  const open = (file: string): Exports => {
    const before = done.get(file);
    if (before) return before;
    const body = code.get(file);
    if (body === undefined) throw new Error(`There is no ${file} in packages/ui-mobile/surfaces`);
    const out: Exports = {};
    done.set(file, out);
    const need = (name: string): unknown => (name.startsWith('./') ? open(name.slice(2)) : packages(name));
    new Function('need', 'out', ...Object.keys(globals), body)(need, out, ...Object.values(globals));
    return out;
  };
  return open;
};
