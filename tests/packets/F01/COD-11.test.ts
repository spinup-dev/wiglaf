// COD-11: functions up to 40 lines (150 for a component), files up to 300, 4 arguments, complexity 10.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { greenRepo, HERE, lines, machineHas, Repo, type Said, under } from './help.ts';

const PLAIN = 'packages/memory/domain/rule.ts';
const lint = (path: string, body: string): Said => new Repo({ [path]: body }).take('biome.json').lint();
const expectFault = (path: string, body: string, rule: string): void => {
  const said = lint(path, body);
  expect(said.out).toContain(path);
  expect(said.out).toContain(`lint/${rule}`);
  expect(said.ok).toBe(false);
};
const expectGood = (path: string, body: string): void => {
  expect(lint(path, body)).toEqual({ ok: true, out: expect.stringContaining('Checked 2 files') });
};

/** A function with that many lines from its first to its last one. */
const longFunction = (total: number): string =>
  `export const sum = (a: number): number => {\n  let all = a;\n${lines(total - 4, (i) => `  all += ${i};`)}\n  return all;\n};\n`;
/** A component with that many lines from its first to its last one, most of them work before the drawing. */
const longComponent = (total: number): string =>
  `export const Page = () => {\n  let all = 0;\n${lines(total - 4, (i) => `  all += ${i};`)}\n  return <p>{all}</p>;\n};\n`;
/** The same, but most of its lines are the drawing. */
const longDrawing = (total: number): string =>
  `export const Page = () => {\n  return (\n    <ul>\n${lines(total - 6, (i) => `      <li>${i}</li>`)}\n    </ul>\n  );\n};\n`;
const fileOf = (count: number): string => `${lines(count, (i) => `export const a${i} = ${i};`)}\n`;
const withArguments = (count: number): string => {
  const names = ['a', 'b', 'c', 'd', 'e'].slice(0, count);
  return `export const sum = (${names.map((n) => `${n}: number`).join(', ')}): number => ${names.join(' + ')};\n`;
};
const withBranches = (count: number): string =>
  `export const steps = (a: number): number => {\n  let all = 0;\n${lines(count, (i) => `  if (a > ${i}) {\n    all += 1;\n  }`)}\n  return all;\n};\n`;

describe('COD-11', () => {
  it('lets through what is just small enough', () => {
    expectGood(PLAIN, longFunction(40));
    expectGood(PLAIN, fileOf(300));
    expectGood(PLAIN, withArguments(4));
    expectGood(PLAIN, withBranches(10));
  });
  it('finds a function with 41 lines between its braces', () => {
    expectFault(PLAIN, longFunction(43), 'complexity/noExcessiveLinesPerFunction');
  });
  it('finds a long method of a class too', () => {
    const body = `export class Store {\n  all = 0;\n  add(): void {\n${lines(41, (i) => `    this.all += ${i};`)}\n  }\n}\n`;
    expectFault(PLAIN, body, 'complexity/noExcessiveLinesPerFunction');
  });
  it('finds a file of 301 lines', () => {
    expectFault(PLAIN, fileOf(301), 'style/noExcessiveLinesPerFile');
  });
  it('finds 5 arguments', () => {
    expectFault(PLAIN, withArguments(5), 'complexity/useMaxParams');
  });
  it('finds a complexity of 11', () => {
    expectFault(PLAIN, withBranches(11), 'complexity/noExcessiveCognitiveComplexity');
  });

  it.each(['packages/blocks/tasks/web/index.tsx', 'apps/web/src/page.tsx', 'packages/ui-web/src/dialog.tsx'])(
    'gives a component 150 lines, and no more, in %s',
    (path) => {
      expectGood(path, longComponent(150));
      expectFault(path, longComponent(153), 'complexity/noExcessiveLinesPerFunction');
    },
  );
  it('counts the lines that a component draws', () => {
    const sizes = (total: number) => new Repo({ 'apps/web/src/page.tsx': longDrawing(total) }).tool('sizes');
    expect(sizes(150).ok).toBe(true);
    expect(sizes(200)).toEqual({ ok: false, out: expect.stringContaining('apps/web/src/page.tsx:1 ') });
  });
  it.each(['packages/blocks/tasks/web/sum.ts', 'apps/web/src/sum.ts'])(
    "doesn't give the 150 lines of a component to a plain function in %s",
    (path) => {
      expectFault(path, longFunction(60), 'complexity/noExcessiveLinesPerFunction');
    },
  );
  it('lets only the given files in packages/protocol/src be longer', () => {
    expectGood('packages/protocol/src/wire.ts', fileOf(400));
    expectFault('packages/protocol/index.ts', fileOf(301), 'style/noExcessiveLinesPerFile');
  });

  it('says the same numbers to clippy', () => {
    const rules = readFileSync(join(HERE, 'build/rules/clippy.toml'), 'utf8');
    expect(rules).toMatch(/^too-many-lines-threshold = 40$/m);
    expect(rules).toMatch(/^too-many-arguments-threshold = 4$/m);
    expect(rules).toMatch(/^cognitive-complexity-threshold = 10$/m);
  });
});

const RUST = {
  too_many_lines: `/// Adds.\npub fn sum(a: u64) -> u64 {\n    let mut all = a;\n${lines(44, (i) => `    all += ${i};`)}\n    all\n}\n`,
  too_many_arguments:
    '/// Adds.\npub fn sum(a: u32, b: u32, c: u32, d: u32, e: u32) -> u32 {\n    a + b + c + d + e\n}\n',
  cognitive_complexity: `/// Counts.\npub fn steps(a: u32) -> u32 {\n    let mut all = 0;\n${lines(11, (i) => `    if a > ${i} {\n        all += 1;\n    }`)}\n    all\n}\n`,
};
describe('COD-11, in Rust, as pnpm gate asks clippy', () => {
  const clippy = (body?: string): string => {
    const repo = greenRepo().real('cargo').remove('rust-toolchain.toml');
    repo.swap('Cargo.toml', '[workspace.package]', `${lintsOf()}\n[workspace.package]`);
    repo.write({ 'crates/core/Cargo.toml': `${repo.read('crates/core/Cargo.toml')}\n[lints]\nworkspace = true\n` });
    if (body) repo.write({ 'crates/core/src/lib.rs': body });
    return under('clippy', repo.gate().out);
  };
  /** The lints of the real Cargo.toml, which every crate takes. */
  const lintsOf = (): string =>
    /\[workspace\.lints\.rust\][\s\S]*?(?=\n# One list)/.exec(readFileSync(join(HERE, 'Cargo.toml'), 'utf8'))?.[0] ??
    '';

  const HAS_CLIPPY = machineHas('cargo', 'clippy', '--version');

  it('has clippy in CI, so what follows is really looked at there', () => {
    expect(HAS_CLIPPY || !process.env.CI).toBe(true);
  });
  it('lets a small function through', () => {
    if (!HAS_CLIPPY) return;
    expect(clippy()).toBe('');
  });
  it.each(Object.entries(RUST))('finds %s', (lint, body) => {
    if (!HAS_CLIPPY) return;
    expect(clippy(body)).toMatch(new RegExp(`clippy::${lint}|clippy::${lint.replaceAll('_', '-')}`));
  });
});
