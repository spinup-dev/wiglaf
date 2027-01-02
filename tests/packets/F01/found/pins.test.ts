// STK-1. tools/repo/stack.ts:118 accepts a substring, so the active runtime can differ from the one tested.
// tools/repo/images.ts:5 reads only a bare image key at the start of a line. Compose accepts both forms below.
// tools/repo/cargo.ts:8 misses a dependency table written on one line, letting a crate choose its own version.
import { expect, it } from 'vitest';
import { greenRepo } from '../help.ts';

const compose = 'deploy/single/compose.yaml';
const crate = 'crates/core/Cargo.toml';

it.each([
  ['longer Node patch', '.node-version', '26.15.10\n'],
  ['commented Rust pin', 'rust-toolchain.toml', '[toolchain]\n# channel = "1.100.1"\nchannel = "1.99.0"\n'],
  ['inline service', compose, 'services:\n  web: { image: node:20 }\n'],
  ['quoted image key', compose, 'services:\n  web:\n    "image": node:20\n'],
  [
    'inline dependencies',
    crate,
    'dependencies = { serde = "1.0.200" }\n[package]\nname = "core-of-ours"\nversion = "0.0.0"\n',
  ],
] as const)('STK-1 rejects a different version in %s', (_, path, body) => {
  const repo = greenRepo();
  expect(repo.tool('stack').ok).toBe(true);
  expect(repo.write({ [path]: body }).tool('stack')).toEqual({ ok: false, out: expect.stringContaining(path) });
});
