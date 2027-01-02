// What a package.json or Cargo.toml may say that a builder makes for a new folder of its packet: GAT-1.
// Only what is named here is let through, so a field that nobody thought of is refused too.
import { read, readJson } from '../repo/run.ts';
import type { Stack } from '../repo/stack.ts';

type Fields = Record<string, unknown>;
type Rule = { isRight: (value: unknown) => boolean; want: string };
const stack = (): Stack => readJson<Stack>('build/stack.json');
const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const matches =
  (pattern: RegExp) =>
  (value: unknown): boolean =>
    typeof value === 'string' && pattern.test(value);

const CATALOGS = ['web', 'server', 'phone', 'tools'] as const;
/** One of our own packages, or one that stands in stack.json under the catalog it names. */
const isListed = (name: string, version: unknown): boolean => {
  if (version === 'workspace:*') return /^@app\/[\w-]+$/.test(name);
  const catalog = CATALOGS.find((c) => version === `catalog:${c}`);
  return catalog !== undefined && Object.hasOwn(stack()[catalog], name);
};
const isInside = matches(/^\.\/(?!.*(^|\/)\.\.(\/|$))/);
const FIELDS = new Map<string, Rule>([
  ['name', { isRight: matches(/^@app\/[\w-]+$/), want: 'a name of ours, such as "@app/audit"' }],
  ['version', { isRight: matches(/^\d+\.\d+\.\d+$/), want: '"0.0.0"' }],
  ['private', { isRight: (value) => value === true, want: 'true' }],
  ['type', { isRight: (value) => value === 'module', want: '"module"' }],
  [
    'exports',
    {
      isRight: (value) => isFields(value) && Object.values(value).every(isInside),
      want: 'a list of files in its own folder, such as { ".": "./index.ts" }',
    },
  ],
]);
const LISTS = new Set(['dependencies', 'devDependencies']);

const listFaults = (path: string, field: string, list: unknown): string[] => {
  if (!isFields(list)) return [`${path} has "${field}" that is no list of packages`];
  return Object.entries(list)
    .filter(([name, version]) => !isListed(name, version))
    .map(
      ([name, version]) =>
        `${path} asks for ${name} as ${JSON.stringify(version)} in "${field}". Write a package of build/stack.json as "catalog:web", or server, phone or tools, and one of ours as "workspace:*"`,
    );
};
const fieldFaults = (path: string, field: string, value: unknown): string[] => {
  if (LISTS.has(field)) return listFaults(path, field, value);
  const rule = FIELDS.get(field);
  if (!rule) return [`${path} has "${field}". A new one may have only ${[...FIELDS.keys(), ...LISTS].join(', ')}`];
  return rule.isRight(value) ? [] : [`${path} has "${field}": ${JSON.stringify(value)}. It should be ${rule.want}`];
};
const parsed = (path: string): unknown => {
  try {
    return readJson<unknown>(path);
  } catch {
    return undefined;
  }
};
const packageFaults = (path: string): string[] => {
  const manifest = parsed(path);
  if (!isFields(manifest)) return [`${path} can't be read as JSON`];
  const missing = ['name', 'private'].filter((field) => !Object.hasOwn(manifest, field));
  return [
    ...missing.map((field) => `${path} has no "${field}". Write "${field}": ${FIELDS.get(field)?.want}`),
    ...Object.entries(manifest).flatMap(([field, value]) => fieldFaults(path, field, value)),
  ];
};

const TEXT = '"[^"\\\\]*"';
const ours = (field: string): string => `${field}\\.workspace = true`;
/** Each table of a new crate, with the whole lines that may stand in it. There's no TOML parser here, so any other spelling is refused, not guessed at. */
const TABLES = new Map<string, RegExp>([
  [
    'package',
    new RegExp(
      `^(name = "[a-z][\\w-]*"|version = "\\d+\\.\\d+\\.\\d+"|description = ${TEXT}|publish = false|${ours('(edition|rust-version|license|publish)')})$`,
    ),
  ],
  ['lints', /^workspace = true$/],
]);
const CRATE = new RegExp(
  `^([\\w-]+)(\\.workspace = true| = \\{ workspace = true(, default-features = (true|false))?(, features = \\[(${TEXT}(, ${TEXT})*)?\\])? \\})$`,
);
const isLine = (table: string, line: string): boolean => {
  if (table !== 'dependencies' && table !== 'dev-dependencies') return TABLES.get(table)?.test(line) ?? false;
  const crate = CRATE.exec(line)?.[1];
  return crate !== undefined && Object.hasOwn(stack().rust, crate);
};
const CRATE_MAY =
  'A new one may have only name, version, description, and edition, rust-version, license and publish as <field>.workspace = true under [package], workspace = true under [lints], and crates of build/stack.json as <crate>.workspace = true or <crate> = { workspace = true, features = ["..."] } under [dependencies] and [dev-dependencies]';
const HEAD = /^\[([^[\]]*)\]$/;
const crateFaults = (path: string): string[] => {
  const lines = read(path)
    .split('\n')
    .map((line) => line.replace(/^[ \t]+|[ \t]+$/g, ''))
    .filter((line) => line && !line.startsWith('#'));
  let table = '';
  const faults = lines.flatMap((line) => {
    const head = HEAD.exec(line)?.[1];
    table = head ?? table;
    const isKnown = head === undefined ? isLine(table, line) : TABLES.has(head) || /^(dev-)?dependencies$/.test(head);
    return isKnown ? [] : [`${path} has \`${line}\`${head === undefined ? ` under [${table}]` : ''}. ${CRATE_MAY}`];
  });
  const isKept = lines.some((line) => /^publish(\.workspace = true| = false)$/.test(line));
  return isKept ? faults : [...faults, `${path} may be published. Write publish.workspace = true under [package]`];
};
const KNOWN = new Map([
  ['package.json', packageFaults],
  ['Cargo.toml', crateFaults],
]);
export const newManifestFaults = (path: string): string[] =>
  KNOWN.get(path.split('/').at(-1) ?? '')?.(path) ?? [`${path} is a manifest too. Write package.json or Cargo.toml`];
