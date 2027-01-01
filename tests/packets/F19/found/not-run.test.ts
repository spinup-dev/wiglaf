// Faults: tests that nobody runs, or that fail, and the gate is green all the same and says nothing.
//   tools/gate/tests.ts:20   a rule has its test when ACT-1.sql, .spec.ts, .flow.yaml or .rs is there. Only .test.ts is run in a -tests job, so a
//                            .sql with no .test.ts beside it (16.2) is never run at all, and a .spec.ts may pass too early
//   tools/gate/main.ts:33    Rust gets clippy, fmt and shear. No job and no bot ever starts `cargo test`, so F13 is green with a failing test
//   tools/gate/tests.ts:77   runVitest looks at each test, not at the file. An afterAll that throws, or an error that nobody waited for, makes
//                            Vitest red and the gate green. The bot then sends the same commit back
import { describe, expect, it } from 'vitest';
import { Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

const EARLY = `import { expect, test } from '@playwright/test';

test('is there', () => {
  expect(1).toBe(1);
});
`;
describe('a test that is never run', () => {
  it.concurrent.each([
    ['ACT-1.sql', 'select 1;\n'],
    ['ACT-1.spec.ts', EARLY],
    ['ACT-1.flow.yaml', 'appId: app\n---\n- launchApp\n'],
  ])('is named by the gate: %s', async (file, body) => {
    const repo = new Repo();
    repo.branch('ready/K12-tests', { [`tests/packets/K12/${file}`]: body });
    const { ok, out } = await repo.gate('K12-tests');
    // It may refuse it, or say in a note that nobody ran it.
    expect(ok ? out : 'ACT-1').toContain('ACT-1');
  });
  it.concurrent('is run: a failing test of a packet in Rust', async () => {
    const crate = (name: string) =>
      `[package]\nname = "${name}"\nversion.workspace = true\nedition.workspace = true\n\n[lints]\nworkspace = true\n`;
    const repo = new Repo().onMain({
      'crates/core/Cargo.toml': crate('core'),
      'crates/core/src/lib.rs': '',
      'crates/core/README.md': '# core\n',
      'tests/packets/F13/Cargo.toml': crate('f13'),
      'tests/packets/F13/tests/kit_4.rs': '#[test]\nfn holds() {\n    panic!("not built: F13");\n}\n',
    });
    // This cargo finds nothing wrong, but a test fails.
    repo.fake('cargo', 'process.exitCode = process.argv.some((one) => /^(test|nextest)$/.test(one)) ? 1 : 0;');
    repo.branch('ready/F13-build', { 'crates/core/src/lib.rs': '//! Nothing yet.\n' });
    expect(await repo.gate('F13-build')).toMatchObject({ ok: false });
  });
});

describe('a file that Vitest calls red', () => {
  const TEST = 'tests/packets/K12/ACT-1.test.ts';
  it.concurrent('is red in the gate too, when it breaks off after its last test', async () => {
    const after = "\nafterAll(() => {\n  throw new Error('the log is still open');\n});\n";
    const repo = new Repo().onMain({ [TEST]: ACT_1.replace('{ expect', '{ afterAll, expect') + after });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    expect(await repo.gate('K12-build')).toMatchObject({ ok: false });
  });
  it.concurrent('is red in the gate too, when nobody waited for an error', async () => {
    const late = "\nvoid Promise.resolve().then(() => {\n  throw new Error('nobody waited');\n});\n";
    const repo = new Repo().onMain({ [TEST]: ACT_1 });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT + late });
    expect(await repo.gate('K12-build')).toMatchObject({ ok: false });
  });
});
