// STK-1, on what the third repair reads and on what it still passes over.
//   tools/repo/images.ts fromOf  adds the name after AS before the image of that same line is judged, so FROM node AS node is taken for a step
//   tools/repo/stack.ts DOCKERFILE  knows Dockerfile.dev but not gateway.Dockerfile, unless a compose file names it
//   tools/repo/cargo.ts cratesIn  asks only for a version, so a crate from git needs no place in build/stack.json
//   tools/repo/stack.ts lockFaults  compares the catalogs of pnpm-lock.yaml, and never its overrides
import { describe, expect, it } from 'vitest';
import { greenRepo, type Said } from '../help.ts';

const compose = 'deploy/single/compose.yaml';
const docker = 'services/gateway/Dockerfile';
const OK = 'node:26.15.1-slim';
const CRATE = '[package]\nname = "core-of-ours"\nversion = "0.0.0"\n\n[dependencies]\n';
const look = (path: string, body: string): Said =>
  greenRepo()
    .swap('build/stack.json', '"images": {}', '"images": { "node": "26.15.1-slim" }')
    .write({ [path]: body })
    .tool('stack');
const expectRefused = (path: string, body: string, name: string): void => {
  const said = look(path, body);
  expect(said.out).toContain(path);
  expect(said.out).toContain(name);
  expect(said.ok).toBe(false);
};

describe('what the third repair mended stays mended', () => {
  it.each([
    ['a merge key', 'x-base: &base\n  image: node:20\nservices:\n  web:\n    <<: *base\n'],
    ['an aliased service', 'services:\n  web: &web\n    image: node:20\n  second: *web\n'],
    ['JSON on one line', '{"services":{"web":{"image":"node:20","ports":["80:80"]}}}\n'],
    ['the next line', 'services:\n  web:\n    image:\n      node:20\n'],
    ['a key after a nested map', 'services:\n  web:\n    healthcheck:\n      retries: 3\n    image: node:20\n'],
    ['dockerfile_inline', 'services:\n  web:\n    build:\n      dockerfile_inline: |\n        FROM node:20\n'],
  ])('finds an old image given through %s', (_, body) => {
    expectRefused(compose, body, 'node is 20');
  });
  it('finds an old image in a FROM that goes on after an empty line', () => {
    expectRefused(docker, 'FROM \\\n\n  node:20\n', 'node is 20');
  });
  it('leaves FROM scratch alone', () => {
    const said = look(docker, `FROM ${OK} AS build\nFROM scratch\nCOPY --from=build /a /a\n`);
    expect(said.ok, said.out).toBe(true);
  });
});

describe('what it still gets wrong', () => {
  it('finds an image without a version when the step has the same name', () => {
    expectRefused(docker, 'FROM node AS node\nRUN true\n', 'node');
  });
  it('looks in a file called gateway.Dockerfile', () => {
    expectRefused('services/gateway/gateway.Dockerfile', 'FROM node:20\n', 'node');
  });
  it('finds a crate from git that build/stack.json does not know', () => {
    expectRefused(
      'crates/core/Cargo.toml',
      `${CRATE}redis = { git = "https://github.com/redis-rs/redis-rs" }\n`,
      'redis',
    );
  });
  it('leaves one of our own crates alone, which has a path and no version', () => {
    const said = look('crates/core/Cargo.toml', `${CRATE}folders = { path = "../folders" }\n`);
    expect(said.ok, said.out).toBe(true);
  });
});

describe('the overrides of pnpm-lock.yaml, which close known holes', () => {
  const locked = (overrides: string): Said => {
    const repo = greenRepo()
      .swap('build/stack.json', '"overrides": {}', '"overrides": { "ws@8.23.1": "8.23.4" }')
      .write({ 'pnpm-lock.yaml': `lockfileVersion: '9.0'\n\n${overrides}importers:\n\n  .: {}\n` });
    repo.tool('stack', {}, '--write');
    return repo.tool('stack');
  };

  it('passes when they are the ones in build/stack.json', () => {
    const said = locked('overrides:\n  ws@8.23.1: 8.23.4\n\n');
    expect(said.ok, said.out).toBe(true);
  });
  it.each([
    ['another version', 'overrides:\n  ws@8.23.1: 8.23.3\n\n'],
    ['no overrides at all', ''],
  ])('finds a lock file with %s', (_, overrides) => {
    const said = locked(overrides);
    expect(said.out).toContain('pnpm-lock.yaml');
    expect(said.out).toContain('ws');
    expect(said.ok).toBe(false);
  });
});
