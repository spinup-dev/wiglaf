import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const ROOTS = ['packages', 'apps', 'services', 'products'];
const SKIP = new Set(['node_modules', 'generated', 'dist', 'target', '.git', '.turbo']);

const walk = (folder: string, out: string[] = []): string[] => {
  if (!existsSync(folder)) return out;
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (entry.isFile()) out.push(path);
  }
  return out;
};

const flatten = (value: unknown, before: string, out: Record<string, string>): void => {
  if (typeof value === 'string') {
    out[before] = value;
    return;
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return;
  for (const [key, child] of Object.entries(value)) {
    flatten(child, before === '' ? key : `${before}.${key}`, out);
  }
};

type Table = Record<string, Record<string, string>>;

const fromFile = (path: string): { prefix: string; language: string; words: Record<string, string> } | undefined => {
  const relative = path.slice(ROOT.length + 1);
  const match = /^(.*)\/words\/([^/]+)\.json$/.exec(relative);
  if (!match) return undefined;
  const folder = match[1] ?? '';
  const language = match[2] ?? '';
  const prefix = basename(folder);
  const words: Record<string, string> = {};
  flatten(JSON.parse(readFileSync(path, 'utf8')) as unknown, '', words);
  const named = Object.fromEntries(Object.entries(words).map(([key, text]) => [`${prefix}.${key}`, text]));
  return { prefix, language, words: named };
};

/** A module and not a .json: Node wants an import attribute for JSON, and a module needs nothing in Node, Vite or Metro. */
const moduleOf = (table: Table): string =>
  [
    "// Made by pnpm gen from each package's words/<language>.json. Change the words there.",
    "import type { WordsTable } from '../domain/words.ts';",
    '',
    `export const words: WordsTable = ${JSON.stringify(table, null, 2)};`,
    '',
  ].join('\n');

/** pnpm gen calls this. One made file with the words of every package, block, service and app. */
export const make = (): Record<string, string> => {
  const table: Table = {};
  const paths = ROOTS.flatMap((name) => walk(join(ROOT, name))).sort();
  for (const path of paths) {
    const found = fromFile(path);
    if (!found) continue;
    const bucket = table[found.language] ?? {};
    for (const [key, text] of Object.entries(found.words)) {
      bucket[key] = text;
    }
    table[found.language] = bucket;
  }
  const sorted: Table = {};
  for (const language of Object.keys(table).sort()) {
    const entries = Object.entries(table[language] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1));
    sorted[language] = Object.fromEntries(entries);
  }
  return { 'packages/i18n/generated/words.ts': moduleOf(sorted) };
};
