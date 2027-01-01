// STK-1: build/stack.json names every version, and everything else follows it.
//   pnpm check:stack           looks
//   pnpm check:stack --write   writes the versions into pnpm-workspace.yaml and Cargo.toml
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { command, files, ROOT, read, readJson, there } from './run.ts';

type Versions = Record<string, string>;
export type Stack = {
  runtimes: { node: string; pnpm: string; rust: string; rustEdition: string };
  images: Versions;
  web: Versions;
  server: Versions;
  phone: Versions;
  tools: Versions;
  rust: Versions;
  pnpm: { overrides: Versions; ignoredOptionalDependencies: string[] };
};
const CATALOGS = ['web', 'server', 'phone', 'tools'] as const;
const FOLDERS = ['apps/*', 'services/*', 'packages/*', 'packages/blocks/*', 'packages/connectors/*', 'tests'];
const MARK = 'Made from build/stack.json by pnpm check:stack --write. Change it there.';

const quoted = (value: string): string => `'${value}'`;
const lines = (versions: Versions, indent: string): string =>
  Object.entries(versions)
    .map(([name, version]) => `${indent}${quoted(name)}: ${quoted(version)}`)
    .join('\n');

export const workspaceFile = (stack: Stack): string =>
  [
    `# ${MARK}`,
    `packages:\n${FOLDERS.map((f) => `  - ${quoted(f)}`).join('\n')}`,
    `catalogs:\n${CATALOGS.map((name) => `  ${name}:\n${lines(stack[name], '    ')}`).join('\n')}`,
    `overrides:\n${lines(stack.pnpm.overrides, '  ')}`,
    `ignoredOptionalDependencies:\n${stack.pnpm.ignoredOptionalDependencies.map((n) => `  - ${quoted(n)}`).join('\n')}`,
    'catalogMode: strict\nlinkWorkspacePackages: true\nsaveExact: true\nautoInstallPeers: false\n',
  ].join('\n');

/** The list between the two marks in Cargo.toml. What stands around it is written by hand. */
export const crateList = (stack: Stack): string =>
  lines(stack.rust, '').replace(/^'([^']+)': '([^']+)'$/gm, '$1 = "=$2"');
const CRATES = /(# versions: from build\/stack\.json)[\s\S]*?(\n# end of versions)/;
const cargoFile = (old: string, stack: Stack): string =>
  old.replace(CRATES, (_, start, end) => `${start}\n${crateList(stack)}${end}`);

type Manifest = {
  dependencies?: Versions;
  devDependencies?: Versions;
  peerDependencies?: Versions;
  optionalDependencies?: Versions;
  packageManager?: string;
};
const manifestFaults = (path: string, stack: Stack): string[] => {
  const manifest = readJson<Manifest>(path);
  const lists = [
    manifest.dependencies,
    manifest.devDependencies,
    manifest.optionalDependencies,
    manifest.peerDependencies,
  ];
  const all = lists.flatMap((list) => Object.entries(list ?? {}));
  return all.flatMap(([name, version]) => {
    if (version.startsWith('workspace:')) return name.startsWith('@app/') ? [] : [`${path}: ${name} isn't one of ours`];
    const catalog = /^catalog:(\w+)$/.exec(version)?.[1];
    if (!catalog) return [`${path}: ${name} says ${version}. Write "catalog:web", or server, phone or tools`];
    const known = (stack as unknown as Record<string, Versions>)[catalog]?.[name];
    return known ? [] : [`${path}: ${name} isn't in build/stack.json under ${catalog}. Ask for it first`];
  });
};
/** Each crate that a Cargo.toml asks for with a version of its own, in one word, between braces or as a table. */
const ownVersions = (text: string): string[] =>
  text.split(/^(?=\[)/m).flatMap((table) => {
    const title = /^\[([^\]]+)\]/.exec(table)?.[1] ?? '';
    const single = /(?:^|\.)(?:workspace\.)?(?:dev-|build-)?dependencies\.([\w-]+)$/.exec(title)?.[1];
    if (single) return /^version\s*=/m.test(table) ? [single] : [];
    if (!/dependencies$/.test(title)) return [];
    return [...table.matchAll(/^([\w-]+)\s*=\s*(.+)$/gm)]
      .filter(([, , value = '']) => /^"|\bversion\s*=/.test(value))
      .map(([, name = '']) => name);
  });
const crateFaults = (path: string): string[] =>
  ownVersions(path === 'Cargo.toml' ? read(path).replace(CRATES, '') : read(path)).map(
    (name) =>
      `${path}: ${name} has a version of its own. Write ${name}.workspace = true, and the version in stack.json`,
  );

const IMAGE = /^\s*(?:image:\s*|FROM\s+(?:--\S+\s+)*)["']?([^\s"'#]+)["']?/gim;
/** Images of ours have no version here: they carry the one of the release. A name from "AS build" is no image. */
const imageFaults = (path: string, stack: Stack): string[] => {
  const text = read(path);
  const steps = new Set([...text.matchAll(/\sAS\s+(\S+)/gi)].map((m) => m[1]));
  return [...text.matchAll(IMAGE)].flatMap(([, whole = '']) => {
    if (whole.startsWith('$') || whole === 'scratch' || steps.has(whole)) return [];
    const bare = (whole.split('@')[0] ?? whole).replace(/^docker\.io\/(library\/)?/, '');
    const [, image = bare, tag] = /^(.+?)(?::([^:/]+))?$/.exec(bare) ?? [];
    const known = stack.images[image];
    if (!known) return [`${path}: the image ${image} isn't in build/stack.json. Ask for it first`];
    return known === tag ? [] : [`${path}: ${image} is ${tag ?? 'without a version'}, and stack.json says ${known}`];
  });
};

const lockFaults = (stack: Stack): string[] => {
  if (!there('pnpm-lock.yaml')) return ['pnpm-lock.yaml is missing'];
  const head = read('pnpm-lock.yaml').split('\nimporters:')[0] ?? '';
  const catalog = (name: string) => head.split(`\n  ${name}:\n`)[1]?.split(/\n {2}\w/)[0] ?? '';
  return CATALOGS.flatMap((name) =>
    [...catalog(name).matchAll(/^ {4}'?([^':]+)'?:\n {6}specifier: (.+)\n {6}version: (.+)$/gm)]
      .map((m) => m.slice(1).map((word) => word.replaceAll("'", '')))
      .filter(([dependency = '', ...both]) => both.some((version) => version !== stack[name][dependency]))
      .map(([dependency, , version]) => `pnpm-lock.yaml: ${dependency} is ${version} under ${name}. Run pnpm install`),
  );
};

/** Cargo.lock has to hold our version of each crate that one of our own asks for. Others may bring a second one along. */
const crateLockFaults = (stack: Stack): string[] => {
  if (!there('Cargo.lock')) return [];
  const locked = [...read('Cargo.lock').matchAll(/^name = "([^"]+)"\nversion = "([^"]+)"/gm)].map(
    (m) => `${m[1]} ${m[2]}`,
  );
  const asked = files(/.\/Cargo\.toml$/)
    .map(read)
    .join('\n');
  return Object.entries(stack.rust)
    .filter(([name]) => new RegExp(`^${name}(\\.workspace|\\s*=)|dependencies\\.${name}\\]`, 'm').test(asked))
    .filter(([name, version]) => !locked.includes(`${name} ${version}`))
    .map(([name, version]) => `Cargo.lock: ${name} isn't ${version}. Run cargo update -p ${name}`);
};

export const stackFaults = (): string[] => {
  const stack = readJson<Stack>('build/stack.json');
  const old = (path: string, now: string) =>
    there(path) && read(path) === now ? [] : [`${path} isn't what build/stack.json says. Run pnpm check:stack --write`];
  const pinned = (path: string, want: string) => (read(path).includes(want) ? [] : [`${path} should say ${want}`]);
  return [
    ...old('pnpm-workspace.yaml', workspaceFile(stack)),
    ...old('Cargo.toml', cargoFile(read('Cargo.toml'), stack)),
    ...pinned('package.json', `"packageManager": "pnpm@${stack.runtimes.pnpm}"`),
    ...pinned('.node-version', stack.runtimes.node),
    ...pinned('rust-toolchain.toml', `channel = "${stack.runtimes.rust}"`),
    ...lockFaults(stack),
    ...crateLockFaults(stack),
    ...files(/(^|\/)package\.json$/).flatMap((path) => manifestFaults(path, stack)),
    ...files(/(^|\/)Cargo\.toml$/).flatMap(crateFaults),
    ...files(/(^|\/)(Dockerfile[^/]*|(docker-)?compose[^/]*\.ya?ml)$/).flatMap((path) => imageFaults(path, stack)),
  ];
};

if (process.argv.includes('--write')) {
  const stack = readJson<Stack>('build/stack.json');
  writeFileSync(join(ROOT, 'pnpm-workspace.yaml'), workspaceFile(stack));
  writeFileSync(join(ROOT, 'Cargo.toml'), cargoFile(read('Cargo.toml'), stack));
}
await command(import.meta.url, stackFaults, 'Every version is the one in build/stack.json.');
