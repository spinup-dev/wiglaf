// What the Cargo.toml of each crate asks for, for check:stack (STK-1) and for the limits in Rust (COD-11).
import { files, read } from './run.ts';

type Setting = { name: string; value: string };

/** Only commas outside strings, arrays and nested tables separate inline settings. */
const inlineFields = (body: string): string[] => {
  const fields = [];
  let depth = 0;
  let start = 0;
  for (const token of body.matchAll(/"(?:\\.|[^"\\])*"|'[^']*'|[{}[\],]/g)) {
    const [mark] = token;
    if (mark === '{' || mark === '[') depth++;
    if (mark === '}' || mark === ']') depth--;
    if (mark === ',' && depth === 0) {
      fields.push(body.slice(start, token.index));
      start = token.index + 1;
    }
  }
  return [...fields, body.slice(start)];
};

const expand = (name: string, value: string): Setting[] => {
  const body = /^\{(.*)\}\s*(?:#.*)?$/.exec(value)?.[1];
  if (body === undefined) return [{ name, value }];
  return inlineFields(body).flatMap((field) => {
    const equal = field.indexOf('=');
    const key = field.slice(0, equal).replace(/["'\s]/g, '');
    return equal < 0 ? [] : expand(`${name}.${key}`, field.slice(equal + 1).trim());
  });
};

/** Every setting under its whole name, such as dependencies.serde.version, however it's spread over tables, dots and quotes. */
export const settingsOf = (toml: string): Setting[] =>
  toml.split(/^(?=[ \t]*\[)/m).flatMap((table) => {
    const title = /^\s*\[+([^\]]+)\]/.exec(table)?.[1];
    return [...table.matchAll(/^[ \t]*([\w."' \t-]+?)\s*=\s*(.+)$/gm)].flatMap(([, key = '', value = '']) =>
      expand((title ? `${title}.${key}` : key).replace(/["'\s]/g, ''), value),
    );
  });

const DEPENDENCY = /(?:^|\.)(?:dev-|build-)?dependencies\.([\w-]+)(\.[\w-]+)?$/;
type Crate = { crate: string; hasVersion: boolean; isFromGit: boolean };
/** Each crate that a Cargo.toml asks for, and whether it does so with a version of its own or straight from git. */
export const cratesIn = (toml: string): Crate[] =>
  settingsOf(toml).flatMap(({ name, value }) => {
    const [, crate, part] = DEPENDENCY.exec(name) ?? [];
    const hasVersion = part ? part === '.version' : /^["']|\bversion["']?\s*=/.test(value);
    return crate ? [{ crate, hasVersion, isFromGit: part === '.git' }] : [];
  });

/** The limits stand in Cargo.toml at the top, and clippy holds only those crates to them that say so. */
export const limitFaults = (): string[] =>
  files(/.\/Cargo\.toml$/)
    .filter((path) => !settingsOf(read(path)).some((s) => s.name === 'lints.workspace' && /^true\b/.test(s.value)))
    .map((path) => `${path} doesn't take our limits. Write [lints], and under it workspace = true`);
