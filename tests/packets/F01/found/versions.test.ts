// Faults in tools/repo/stack.ts: versions that stand where check:stack doesn't look.
//   :77  a crate's own version as `serde.version = "1"`, or with its name between quotes. crateLockFaults (:124) passes over both too
//   :93  an image whose name begins with $ is taken for one of ours, also when its version stands beside it. COPY --from isn't read
//   :105 a pnpm-lock.yaml with Windows line ends has no catalog that the check can find, and that counts as good
import { describe, expect, it } from 'vitest';
import { greenRepo, type Repo } from '../help.ts';

const CRATE = '[package]\nname = "core-of-ours"\nversion = "0.0.0"\nedition.workspace = true\n\n[dependencies]\n';
const OLD_LOCK =
  "lockfileVersion: '9.0'\n\ncatalogs:\n  server:\n    zod:\n      specifier: 4.6.6\n      version: 4.6.6\n\nimporters:\n\n  .: {}\n";
const expectNamed = (repo: Repo, word: string): void => {
  const said = repo.tool('stack');
  expect(said.out).toContain(word);
  expect(said.ok).toBe(false);
};

describe('check:stack', () => {
  it.each([
    ['with a dot', 'serde.version = "1.0.200"\n'],
    ['with its name between quotes', '"serde" = "1.0.200"\n'],
  ])("finds a crate's own version, written %s", (_, line) => {
    expectNamed(greenRepo().write({ 'crates/core/Cargo.toml': CRATE + line }), 'serde');
  });
  it.each([
    ['in an ARG', 'services/a/Dockerfile', `ARG BASE=node:20\nFROM \${BASE}\n`],
    ['that files are copied from', 'services/a/Dockerfile', 'FROM scratch\nCOPY --from=node:20 /a /a\n'],
    ['that stands in when nothing is set', 'deploy/compose.yaml', `services:\n  a:\n    image: \${NODE:-node:20}\n`],
  ])('finds an image %s', (_, path, body) => {
    expectNamed(greenRepo().write({ [path]: body }), path);
  });
  it.each([
    ['our own', OLD_LOCK],
    ['Windows', OLD_LOCK.replaceAll('\n', '\r\n')],
  ])('finds another version in a lock file with %s line ends', (_, body) => {
    expectNamed(greenRepo().write({ 'pnpm-lock.yaml': body }), 'zod');
  });
});
