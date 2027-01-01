// What the Cargo.toml of each crate asks for, for check:stack (STK-1) and for the limits in Rust (COD-11).
import { files, read } from './run.ts';

/** Every setting under its whole name, such as dependencies.serde.version, however it's spread over tables, dots and quotes. */
export const settingsOf = (toml: string): { name: string; value: string }[] =>
  toml.split(/^(?=[ \t]*\[)/m).flatMap((table) => {
    const title = /^\s*\[+([^\]]+)\]/.exec(table)?.[1];
    return [...table.matchAll(/^[ \t]*([\w."' \t-]+?)\s*=\s*(.+)$/gm)].map(([, key = '', value = '']) => ({
      name: (title ? `${title}.${key}` : key).replace(/["'\s]/g, ''),
      value,
    }));
  });

const DEPENDENCY = /(?:^|\.)(?:dev-|build-)?dependencies\.([\w-]+)(\.[\w-]+)?$/;
/** Each crate that a Cargo.toml asks for, and whether it does so with a version of its own. */
export const cratesIn = (toml: string): { crate: string; hasVersion: boolean }[] =>
  settingsOf(toml).flatMap(({ name, value }) => {
    const [, crate, part] = DEPENDENCY.exec(name) ?? [];
    const hasVersion = part ? part === '.version' : /^["']|\bversion["']?\s*=/.test(value);
    return crate ? [{ crate, hasVersion }] : [];
  });

/** The limits stand in Cargo.toml at the top, and clippy holds only those crates to them that say so. */
export const limitFaults = (): string[] =>
  files(/.\/Cargo\.toml$/)
    .filter((path) => !settingsOf(read(path)).some((s) => s.name === 'lints.workspace' && /^true\b/.test(s.value)))
    .map((path) => `${path} doesn't take our limits. Write [lints], and under it workspace = true`);
