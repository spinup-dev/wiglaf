// Faults in COD-11 for Rust.
//   tools/gate/main.ts:44  the limits stand in [workspace.lints] of Cargo.toml, and a crate takes them only when it says `[lints] workspace = true`.
//                          Nothing looks whether it does, and without it clippy doesn't count lines, arguments or branches
//   no file                clippy has no limit for the length of a file, so nothing holds a .rs file to 300 lines
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { greenRepo, HERE, lines, machineHas } from '../help.ts';

const LIB = 'crates/core/src/lib.rs';
const LONG = `/// Adds.\npub fn sum(a: u64) -> u64 {\n    let mut all = a;\n${lines(44, (i) => `    all += ${i};`)}\n    all\n}\n`;
const LINTS =
  /\[workspace\.lints\.rust\][\s\S]*?(?=\n# One list)/.exec(readFileSync(join(HERE, 'Cargo.toml'), 'utf8'))?.[0] ?? '';

describe('COD-11, in Rust', () => {
  it("finds a long function in a crate that doesn't take the lints of the workspace", () => {
    if (!machineHas('cargo', '+stable', 'clippy', '--version')) return;
    /** A new repo each time: a second run in the same one fails for another reason, see leftovers.test.ts. */
    const said = (lints: string): string => {
      const repo = greenRepo()
        .write({ [LIB]: LONG })
        .real('cargo');
      repo.swap('Cargo.toml', '[workspace.package]', `${LINTS}\n[workspace.package]`);
      repo.write({ 'crates/core/Cargo.toml': repo.read('crates/core/Cargo.toml') + lints });
      return repo.gate({ RUSTUP_TOOLCHAIN: 'stable' }).out;
    };
    expect(said('\n[lints]\nworkspace = true\n')).toContain('crates/core');
    expect(said('')).toContain('crates/core');
  });
  it('finds a .rs file of more than 300 lines', () => {
    const body = lines(310, (i) => `/// Number ${i}.\npub const A${i}: u32 = ${i};`);
    expect(
      greenRepo()
        .write({ [LIB]: `${body}\n` })
        .gate().out,
    ).toContain(LIB);
  });
});
