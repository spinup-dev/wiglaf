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
  const all = Object.entries({
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.optionalDependencies,
    ...manifest.peerDependencies,
  });
  return all.flatMap(([name, version]) => {
    if (version.startsWith('workspace:')) return name.startsWith('@app/') ? [] : [`${path}: ${name} isn't one of ours`];
    const catalog = /^catalog:(\w+)$/.exec(version)?.[1];
    if (!catalog) return [`${path}: ${name} says ${version}. Write "catalog:web", or server, phone or tools`];
    const known = (stack as unknown as Record<string, Versions>)[catalog]?.[name];
    return known ? [] : [`${path}: ${name} isn't in build/stack.json under ${catalog}. Ask for it first`];
  });
};
const crateFaults = (path: string): string[] =>
  [...read(path).matchAll(/^([\w-]+)\s*=\s*(.+)$/gm)]
    .filter(([, , value]) => /^"[\^~=]?\d|version\s*=/.test(value ?? ''))
    .filter(([, name]) => !['version', 'edition', 'rust-version', 'resolver'].includes(name ?? ''))
    .map(([, name]) => `${path}: ${name} has a version of its own. Write ${name}.workspace = true`);

const imageFaults = (path: string, stack: Stack): string[] =>
  [...read(path).matchAll(/^\s*(?:image:\s*|FROM\s+)([^\s:@$]+):([^\s@]+)/gm)].flatMap(([, image = '', tag]) => {
    const known = stack.images[image.replace(/^docker\.io\/(library\/)?/, '')];
    return known === undefined || known === tag
      ? []
      : [`${path}: ${image} is ${tag}, and build/stack.json says ${known}`];
  });

const lockFaults = (stack: Stack): string[] => {
  if (!there('pnpm-lock.yaml')) return ['pnpm-lock.yaml is missing'];
  const head = read('pnpm-lock.yaml').split('\nimporters:')[0] ?? '';
  const catalog = (name: string) => head.split(`\n  ${name}:\n`)[1]?.split(/\n {2}\w/)[0] ?? '';
  return CATALOGS.flatMap((name) =>
    [...catalog(name).matchAll(/^ {4}'?([^':]+)'?:\n {6}specifier: (.+)$/gm)]
      .filter(([, dependency = '', specifier = '']) => stack[name][dependency] !== specifier.replaceAll("'", ''))
      .map(
        ([, dependency, specifier]) => `pnpm-lock.yaml: ${dependency} is ${specifier} under ${name}. Run pnpm install`,
      ),
  );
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
    ...files(/(^|\/)package\.json$/).flatMap((path) => manifestFaults(path, stack)),
    ...files(/.\/Cargo\.toml$/).flatMap(crateFaults),
    ...files(/(^|\/)(Dockerfile[^/]*|compose[^/]*\.ya?ml)$/).flatMap((path) => imageFaults(path, stack)),
  ];
};

if (process.argv.includes('--write')) {
  const stack = readJson<Stack>('build/stack.json');
  writeFileSync(join(ROOT, 'pnpm-workspace.yaml'), workspaceFile(stack));
  writeFileSync(join(ROOT, 'Cargo.toml'), cargoFile(read('Cargo.toml'), stack));
}
await command(import.meta.url, stackFaults, 'Every version is the one in build/stack.json.');
