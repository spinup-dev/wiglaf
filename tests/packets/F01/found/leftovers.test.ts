// Fault: biome.json:4. Biome isn't told what git leaves out, so it looks into target/, which clippy fills in the same stage of the gate.
// The first run of `pnpm gate` in a repo with a crate is green, and every one after it is red over cargo's own JSON.
import { expect, it } from 'vitest';
import { greenRepo } from '../help.ts';

it('lint passes over what cargo left in target/, as git does', () => {
  const repo = greenRepo();
  expect(repo.lint().ok).toBe(true);
  repo.write({ 'target/.rustc_info.json': '{"rustc_fingerprint":1,"outputs":{},"successes":{}}' });
  expect(repo.git('status', '--porcelain')).toBe('');
  expect(repo.lint().out).not.toContain('target/');
});
