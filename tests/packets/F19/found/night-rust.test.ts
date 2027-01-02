// Fault: tools/ci/night.ts:8-13. The nightly run says every test of every packet that's built, but it only runs Vitest and the
// browser's pictures. The Rust tests of a built packet (16.2) are never run; a failing one stays green every night.
import { expect, it } from 'vitest';
import { json, Repo } from '../help.ts';

const crate = (name: string): string =>
  `[package]\nname = "${name}"\nversion.workspace = true\nedition.workspace = true\n\n[lints]\nworkspace = true\n`;

it.concurrent('runs the Rust tests of a built packet', async () => {
  const repo = new Repo().onMain({
    'crates/core/Cargo.toml': crate('core'),
    'crates/core/src/lib.rs': '',
    'crates/core/README.md': '# core\n',
    'tests/packets/F13/Cargo.toml': crate('f13'),
    'tests/packets/F13/tests/kit_4.rs': '#[test]\nfn holds() {\n    println!("ok");\n}\n',
    'build/ledger.json': json({ merged: ['F13-build'] }),
  });
  await repo.node(['tools/gen/main.ts']);
  repo.commit({ message: 'Made the files', who: { name: 'Meera Rao', mail: 'meera@example.com' } });
  repo.git('push', '-q', 'origin', 'main');
  repo.fake(
    'cargo',
    'if (process.argv.includes("test")) { process.stdout.write("kit_4.rs: failed\\n"); process.exitCode = 1; }',
  );
  const said = await repo.node(['tools/ci/night.ts']);
  expect(said.ok).toBe(false);
  expect(said.out).toMatch(/F13|kit_4|Cargo/);
});
