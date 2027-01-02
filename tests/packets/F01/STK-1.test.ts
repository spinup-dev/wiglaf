// STK-1: one file names every version, and the lock files match it.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { json, Repo } from './help.ts';

const STACK = {
  runtimes: { node: '26.15.1', pnpm: '12.31.0', rust: '1.100.1', rustEdition: '2024' },
  images: { postgres: '18.7-alpine', node: '26.15.1-slim', 'maximhq/bifrost': 'v2.10.0' },
  web: { react: '19.3.1' },
  server: { zod: '4.6.7' },
  phone: { react: '19.3.0' },
  tools: { vitest: '5.1.2' },
  rust: { serde: '1.0.230' },
  pnpm: { overrides: { 'ws@8.23.1': '8.23.4' }, ignoredOptionalDependencies: ['node-liblzma'] },
};
const LOCK = `lockfileVersion: '9.0'

catalogs:
  server:
    zod:
      specifier: 4.6.7
      version: 4.6.7
  web:
    react:
      specifier: 19.3.1
      version: 19.3.1

overrides:
  ws@8.23.1: 8.23.4

importers:

  .: {}
`;
const CARGO_LOCK = (serde: string): string =>
  `version = 4\n\n[[package]]\nname = "serde"\nversion = "${serde}"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n`;
const COMPOSE = `services:
  db:
    image: postgres:18.7-alpine
  models:
    image: maximhq/bifrost:v2.10.0   # the tag starts with v
  gateway:
    image: \${REGISTRY:?}/gateway:\${VERSION:?}
`;
const DOCKERFILE = 'FROM node:26.15.1-slim AS build\nRUN true\nFROM build\n';

const honest = (): Repo => {
  const repo = new Repo({
    'build/stack.json': json(STACK),
    'package.json': json({
      name: 'small',
      packageManager: 'pnpm@12.31.0',
      devDependencies: { vitest: 'catalog:tools' },
    }),
    '.node-version': '26.15.1\n',
    'rust-toolchain.toml': '[toolchain]\nchannel = "1.100.1"\n',
    'pnpm-lock.yaml': LOCK,
    'Cargo.toml':
      '[workspace]\nmembers = []\n\n[workspace.dependencies]\n# versions: from build/stack.json\n# end of versions\n',
    'Cargo.lock': CARGO_LOCK('1.0.230'),
    'packages/memory/package.json': json({
      name: '@app/memory',
      dependencies: { zod: 'catalog:server', '@app/protocol': 'workspace:*' },
    }),
    'crates/core/Cargo.toml':
      '[package]\nname = "core"\nversion = "0.0.0"\n\n[dependencies]\nserde = { workspace = true }\n',
    'deploy/single/compose.yaml': COMPOSE,
    'services/gateway/Dockerfile': DOCKERFILE,
  });
  repo.tool('stack', {}, '--write');
  return repo;
};
/** The check says no, and names the file and the thing in it. */
const expectNamed = (repo: Repo, ...words: string[]): void => {
  const said = repo.tool('stack');
  expect(said.out).toMatch(/^NO\n/);
  for (const word of words) expect(said.out).toContain(word);
  expect(said.ok).toBe(false);
};
const memoryWith = (more: object): string => json({ name: '@app/memory', ...more });
const CRATE = '[package]\nname = "core"\nversion = "0.0.0"\n\n';

describe('STK-1', () => {
  it('passes when every version is the one in build/stack.json', () => {
    const said = honest().tool('stack');
    expect(said.out).toBe('Every version is the one in build/stack.json.\n');
    expect(said.ok).toBe(true);
  });

  it.each([
    ['a version of its own', { dependencies: { zod: '4.6.6' } }, 'zod'],
    ['the very version of the list, but written again', { dependencies: { zod: '4.6.7' } }, 'zod'],
    ['a package the list does not know', { dependencies: { redis: 'catalog:server' } }, 'redis'],
    ['a package from the wrong catalog', { dependencies: { zod: 'catalog:phone' } }, 'zod'],
    ['a version of its own among the optional ones', { optionalDependencies: { zod: '^4' } }, 'zod'],
    [
      'two versions of one package',
      { dependencies: { zod: '4.0.0' }, peerDependencies: { zod: 'catalog:server' } },
      'zod',
    ],
  ])('finds %s in a package.json', (_, more, name) => {
    expectNamed(
      honest().write({ 'packages/memory/package.json': memoryWith(more) }),
      'packages/memory/package.json',
      name,
    );
  });

  it('finds a version that differs in pnpm-workspace.yaml', () => {
    expectNamed(honest().swap('pnpm-workspace.yaml', "'zod': '4.6.7'", "'zod': '4.6.8'"), 'pnpm-workspace.yaml');
  });
  it('finds an override that is missing in pnpm-workspace.yaml', () => {
    expectNamed(honest().swap('pnpm-workspace.yaml', "  'ws@8.23.1': '8.23.4'\n", ''), 'pnpm-workspace.yaml');
  });

  it('finds a version that differs in the list of Cargo.toml', () => {
    expectNamed(honest().swap('Cargo.toml', 'serde = "=1.0.230"', 'serde = "=1.0.229"'), 'Cargo.toml');
  });
  it('finds a version written beside the list of Cargo.toml', () => {
    const repo = honest().swap('Cargo.toml', '# end of versions\n', '# end of versions\nrand = "0.9.0"\n');
    expectNamed(repo, 'Cargo.toml', 'rand');
  });
  it.each([
    ['in one word', '[dependencies]\nserde = "1.0.200"\n'],
    ['between braces', '[dependencies]\nserde = { version = "1.0.200", features = ["derive"] }\n'],
    ['as a table of its own', '[dependencies.serde]\nversion = "1.0.200"\nfeatures = ["derive"]\n'],
  ])("finds a crate's own version, written %s", (_, list) => {
    expectNamed(honest().write({ 'crates/core/Cargo.toml': CRATE + list }), 'crates/core/Cargo.toml', 'serde');
  });

  it.each([
    ['another tag', 'image: postgres:18.7-alpine', 'image: postgres:17.2-alpine', 'postgres'],
    [
      'another tag with its registry',
      'image: postgres:18.7-alpine',
      'image: docker.io/library/postgres:17',
      'postgres',
    ],
    ['another tag between quotes', 'image: postgres:18.7-alpine', 'image: "postgres:17.2-alpine"', 'postgres'],
    ['an image with no tag', 'image: postgres:18.7-alpine', 'image: postgres', 'postgres'],
    ['an image the list does not know', 'image: postgres:18.7-alpine', 'image: redis:8.0', 'redis'],
  ])('finds %s in a compose file', (_, from, to, name) => {
    const path = 'deploy/single/compose.yaml';
    expectNamed(honest().swap(path, from, to), path, name);
  });
  it('looks in a docker-compose.yml too', () => {
    const path = 'deploy/small/docker-compose.yml';
    expectNamed(honest().write({ [path]: 'services:\n  db:\n    image: postgres:17.2-alpine\n' }), path, 'postgres');
  });
  it.each([
    ['another tag', 'FROM node:24-slim\n'],
    ['another tag after a platform', 'FROM --platform=linux/amd64 node:24-slim\n'],
  ])('finds %s in a Dockerfile', (_, body) => {
    const path = 'services/gateway/Dockerfile';
    expectNamed(honest().write({ [path]: body }), path, 'node');
  });

  it.each([
    ['package.json', 'pnpm@12.31.0', 'pnpm@12.30.0'],
    ['.node-version', '26.15.1', '24.0.0'],
    ['rust-toolchain.toml', '1.100.1', '1.99.0'],
  ])('finds another runtime in %s', (path, from, to) => {
    expectNamed(honest().swap(path, from, to), path);
  });

  it('finds a lock file that was asked for another version', () => {
    expectNamed(honest().swap('pnpm-lock.yaml', 'specifier: 4.6.7', 'specifier: 4.6.6'), 'pnpm-lock.yaml', 'zod');
  });
  it('finds a lock file that took another version than the list says', () => {
    expectNamed(honest().swap('pnpm-lock.yaml', 'version: 4.6.7', 'version: 4.6.6'), 'pnpm-lock.yaml', 'zod');
  });
  it('finds a Cargo.lock with another version of a listed crate', () => {
    expectNamed(honest().write({ 'Cargo.lock': CARGO_LOCK('1.0.200') }), 'Cargo.lock', 'serde');
  });
  it('finds that the lock file is gone', () => {
    expectNamed(honest().remove('pnpm-lock.yaml'), 'pnpm-lock.yaml');
  });
});
