// STK-1: build/stack.json names every version, and everything else follows it.
//   pnpm check:stack           looks
//   pnpm check:stack --write   writes the versions into pnpm-workspace.yaml and Cargo.toml
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cratesIn, settingsOf } from './cargo.ts';
import { entriesOf, unquote } from './compose.ts';
import { imagesIn } from './images.ts';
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
/** Packages whose install script stays off: we looked, and they work without it. pnpm never runs a script nobody allowed, and stops at one that isn't here. */
const SCRIPTS_OFF: Record<string, string> = {
  '@openuidev/lang-core': 'It only tells its makers about the install, over the network',
  'cbor-extract':
    'It tries its ready program, and compiles one when that fails. cbor-x reads in plain JavaScript without either',
  'cpu-features':
    'It compiles a look at the processor, with which ssh2 picks its fastest cipher. ssh2 works without it',
  esbuild: "It only swaps its starter for the machine's own program, which arrives as a package of its own",
  protobufjs: 'It only prints a warning about how the package.json above it writes the version of protobufjs',
  ssh2: "It compiles faster ciphers. Without them ssh2 takes Node's own",
  workerd: "It only swaps its starter for the machine's own program, which arrives as a package of its own",
};
const MARK = 'Made from build/stack.json by pnpm check:stack --write. Change it there.';

const quoted = (value: string): string => `'${value}'`;
const scriptsOff = (): string =>
  Object.entries(SCRIPTS_OFF)
    .map(([name, why]) => `  # ${why}\n  ${quoted(name)}: false`)
    .join('\n');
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
    `# Whose install scripts stay off. This list stands in tools/repo/stack.ts.\nallowBuilds:\n${scriptsOff()}`,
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
const crateFaults = (path: string): string[] =>
  cratesIn(path === 'Cargo.toml' ? read(path).replace(CRATES, '') : read(path))
    .filter((c) => c.hasVersion || c.isFromGit)
    .map(({ crate, isFromGit }) => {
      const fault = isFromGit ? 'comes straight from git' : 'has a version of its own';
      return `${path}: ${crate} ${fault}. Write ${crate}.workspace = true, and the version in stack.json`;
    });

const imageFaults = (path: string, stack: Stack): string[] =>
  imagesIn(path, read(path)).flatMap(({ image, tag }) => {
    const version = stack.images[image];
    if (!version) return [`${path}: the image ${image} isn't in build/stack.json. Ask for it first`];
    return version === tag
      ? []
      : [`${path}: ${image} is ${tag ?? 'without a version'}, and stack.json says ${version}`];
  });

/** A top-level block of pnpm-lock.yaml, such as catalogs:, wherever it stands. */
const lockBlock = (text: string, name: string): string => {
  const lines = text.split('\n');
  const at = lines.indexOf(`${name}:`);
  if (at < 0) return '';
  const rest = lines.slice(at + 1);
  const end = rest.findIndex((line) => /^\S/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
};

const catalogOf = (lock: string, name: string): string => {
  const body = lockBlock(lock, 'catalogs');
  const lines = body.split('\n');
  const at = lines.indexOf(`  ${name}:`);
  if (at < 0) return '';
  const rest = lines.slice(at);
  const end = rest.findIndex((line, index) => index > 0 && /^ {2}[^\s]/.test(line));
  return (end < 0 ? rest : rest.slice(0, end)).join('\n');
};

const semver = (version: string): number[] | undefined => {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : undefined;
};

const compare = (a: number[], b: number[]): number => {
  for (let i = 0; i < 3; i++) {
    const diff = (a[i] ?? 0) - (b[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

const inRange = (want: string, have: number[]): boolean => {
  const base = semver(want.slice(1));
  const named = want.slice(0, 1);
  if (!base) return false;
  if (named === '~') return have[0] === base[0] && have[1] === base[1] && compare(have, base) >= 0;
  if (base[0] !== 0) return have[0] === base[0] && compare(have, base) >= 0;
  if (base[1] !== 0) return have[0] === 0 && have[1] === base[1] && compare(have, base) >= 0;
  return have[0] === 0 && have[1] === 0 && compare(have, base) >= 0;
};

const satisfies = (want: string, version: string): boolean => {
  if (!want.startsWith('~') && !want.startsWith('^')) return version === want;
  const have = semver(version);
  return Boolean(have) && inRange(want, have ?? []);
};

/** pnpm writes every override at the top of its lock file, also one that nothing needs today. */
const overrideFaults = (lock: string, wanted: Versions): string[] => {
  const pairs = [...lockBlock(lock, 'overrides').matchAll(/^ {2}('[^']+'|"[^"]+"|\S+): (.+)$/gm)];
  const locked = new Map(pairs.map(([, name = '', version = '']) => [unquote(name), unquote(version)]));
  return [...new Set([...Object.keys(wanted), ...locked.keys()])]
    .filter((name) => locked.get(name) !== wanted[name])
    .map((name) => {
      const [has, wants] = [locked.get(name) ?? 'missing', wanted[name] ?? 'nothing about it'];
      return `pnpm-lock.yaml: the override ${name} is ${has}, and stack.json says ${wants}. Run pnpm install`;
    });
};

const catalogFaults = (lock: string, stack: Stack): string[] =>
  CATALOGS.flatMap((name) =>
    [...catalogOf(lock, name).matchAll(/^ {4}'?([^':]+)'?:\n {6}specifier: (.+)\n {6}version: (.+)$/gm)]
      .map((m) => m.slice(1).map((word) => word.replaceAll("'", '')))
      .filter(([dependency = '', specifier = '', version = '']) => {
        const want = stack[name][dependency] ?? '';
        return specifier !== want || !satisfies(want, version);
      })
      .map(([dependency, , version]) => `pnpm-lock.yaml: ${dependency} is ${version} under ${name}. Run pnpm install`),
  );

const lockFaults = (stack: Stack): string[] => {
  if (!there('pnpm-lock.yaml')) return ['pnpm-lock.yaml is missing'];
  const lock = read('pnpm-lock.yaml');
  return [...catalogFaults(lock, stack), ...overrideFaults(lock, stack.pnpm.overrides)];
};

const hasCrate = (): boolean => files(/(^|\/)Cargo\.toml$/).some((path) => /^\s*\[package\]/m.test(read(path)));

/** Cargo.lock has to hold our version of each crate that one of our own asks for. Others may bring a second one along. */
const crateLockFaults = (stack: Stack): string[] => {
  if (!there('Cargo.lock')) return hasCrate() ? ['Cargo.lock is missing'] : [];
  const locked = [...read('Cargo.lock').matchAll(/^name = "([^"]+)"\nversion = "([^"]+)"/gm)].map(
    (m) => `${m[1]} ${m[2]}`,
  );
  const asked = new Set(files(/.\/Cargo\.toml$/).flatMap((path) => cratesIn(read(path)).map((c) => c.crate)));
  return Object.entries(stack.rust)
    .filter(([name]) => asked.has(name))
    .filter(([name, version]) => !locked.includes(`${name} ${version}`))
    .map(([name, version]) => `Cargo.lock: ${name} isn't ${version}. Run cargo update -p ${name}`);
};

const COMPOSE = /(^|\/)(docker-)?compose[^/]*\.ya?ml$/;
/** Dockerfile, Dockerfile.dev, gateway.Dockerfile, and the last one in small letters too. */
const DOCKERFILE = /(^|\/)(([^/]+\.)?Dockerfile[^/]*|([^/]+\.)?dockerfile)$/;

type Build = { context?: string; dockerfile?: string };

const buildField = (key: string[]): { service: string; field: 'context' | 'dockerfile' } | undefined => {
  const [root, service, build, field] = key;
  if (root !== 'services' || !service || build !== 'build') return undefined;
  return field === 'context' || field === 'dockerfile' ? { service, field } : undefined;
};

const buildsOf = (path: string): Map<string, Build> => {
  const builds = new Map<string, Build>();
  for (const entry of entriesOf(read(path))) {
    const matched = buildField(entry.path);
    if (!matched) continue;
    const found = builds.get(matched.service) ?? {};
    found[matched.field] = entry.value;
    builds.set(matched.service, found);
  }
  return builds;
};

const composeBuildDockerfiles = (path: string): string[] =>
  [...buildsOf(path).values()].flatMap(({ context = '.', dockerfile }) =>
    dockerfile ? [join(dirname(path), context, dockerfile)] : [],
  );

const imagePaths = (): string[] => {
  const compose = files(COMPOSE);
  const docker = files(DOCKERFILE);
  const named = compose.flatMap(composeBuildDockerfiles).filter((path) => !path.startsWith('..') && there(path));
  return [...new Set([...compose, ...docker, ...named])];
};

export const stackFaults = (): string[] => {
  const stack = readJson<Stack>('build/stack.json');
  const old = (path: string, now: string) =>
    there(path) && read(path) === now ? [] : [`${path} isn't what build/stack.json says. Run pnpm check:stack --write`];
  const pinned = (path: string, actual: string | undefined, want: string) =>
    actual === want ? [] : [`${path} should say ${want}`];
  const channel = settingsOf(read('rust-toolchain.toml')).find((s) => s.name === 'toolchain.channel');
  const rust = /^["']([^"']+)["']\s*(?:#.*)?$/.exec(channel?.value ?? '')?.[1];
  return [
    ...old('pnpm-workspace.yaml', workspaceFile(stack)),
    ...old('Cargo.toml', cargoFile(read('Cargo.toml'), stack)),
    ...pinned('package.json', readJson<Manifest>('package.json').packageManager, `pnpm@${stack.runtimes.pnpm}`),
    ...pinned('.node-version', read('.node-version').trim(), stack.runtimes.node),
    ...pinned('rust-toolchain.toml', rust, stack.runtimes.rust),
    ...lockFaults(stack),
    ...crateLockFaults(stack),
    ...files(/(^|\/)package\.json$/).flatMap((path) => manifestFaults(path, stack)),
    ...files(/(^|\/)Cargo\.toml$/).flatMap(crateFaults),
    ...imagePaths().flatMap((path) => imageFaults(path, stack)),
  ];
};

if (process.argv.includes('--write')) {
  const stack = readJson<Stack>('build/stack.json');
  writeFileSync(join(ROOT, 'pnpm-workspace.yaml'), workspaceFile(stack));
  writeFileSync(join(ROOT, 'Cargo.toml'), cargoFile(read('Cargo.toml'), stack));
}
await command(import.meta.url, stackFaults, 'Every version is the one in build/stack.json.');
