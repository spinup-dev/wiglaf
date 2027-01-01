// COD-14: no `any`, no skipped test, no hidden error. Each ignore is on a list with its reason, and the list may only get shorter.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { json, Repo } from './help.ts';

type Place = { file: string; what: string; reason: string };
const LIST = 'build/rules/ignores.json';
const CODE = 'packages/memory/domain/fact.ts';
const TEST = 'packages/memory/domain/fact.test.ts';
const HONEST = {
  [CODE]: 'export const fact = (a: unknown): string => String(a);\n',
  [TEST]:
    "import { expect, it } from 'vitest';\nimport { fact } from './fact.ts';\n\nit('says it', () => {\n  expect(fact(1)).toBe('1');\n});\n",
};
const list = (most: number, ...places: Place[]): string => json({ most, places });
const repoWith = (files: Record<string, string> = {}): Repo =>
  new Repo({ [LIST]: list(0), ...HONEST, ...files }).take('biome.json');
/** Both halves of the rule look: the list of ignores, and Biome. One of them has to name the file. */
const look = (repo: Repo): { ok: boolean; out: string } => {
  const both = [repo.tool('ignores'), repo.lint()];
  return {
    ok: both.every((said) => said.ok),
    out: both
      .filter((said) => !said.ok)
      .map((said) => said.out)
      .join('\n'),
  };
};
const expectFault = (repo: Repo, file: string): void => {
  const said = look(repo);
  expect(said.ok).toBe(false);
  expect(said.out).toContain(file);
};
const skipped = (line: string): string =>
  `import { describe, expect, it, test } from 'vitest';\n\n${line}\nexport { describe, expect, it, test };\n`;
const HIDDEN = '// biome-ignore lint/suspicious/noConsole: the person asked for it in the terminal\nconsole.log(1);\n';
const PLACE: Place = {
  file: CODE,
  what: 'biome-ignore lint/suspicious/noConsole',
  reason: 'This one line has to be printed.',
};

describe('COD-14', () => {
  it('passes when nothing is hidden', () => {
    expect(look(repoWith())).toEqual({ ok: true, out: '' });
  });

  it.each([
    ['as the type of an argument', 'export const fact = (a: any): string => String(a);\n'],
    ['as a way out', 'export const fact = (a: unknown): string => (a as any).text;\n'],
    ['inside another type', 'export const facts = new Map<string, any>();\n'],
  ])('finds any, %s', (_, body) => {
    const said = repoWith({ [CODE]: body }).lint();
    expect(said.out).toContain(CODE);
    expect(said.out).toContain('lint/suspicious/noExplicitAny');
    expect(said.ok).toBe(false);
  });

  it.each([
    "it.skip('later', () => {});",
    "test.skip('later', () => {});",
    "describe.skip('later', () => {});",
    "it.only('just this one', () => {});",
    "it.todo('later');",
    "it.skipIf(true)('later', () => {});",
    "it.runIf(false)('later', () => {});",
    "it.concurrent.skip('later', () => {});",
    "it('later', { skip: true }, () => {});",
  ])('finds a skipped test: %s', (line) => {
    expectFault(repoWith({ [TEST]: skipped(line) }), TEST);
  });
  it('finds a skipped test in Rust', () => {
    const file = 'crates/core/src/lib.rs';
    expectFault(repoWith({ [file]: '#[test]\n#[ignore]\nfn later() {}\n' }), file);
  });

  it.each([
    ['@ts-ignore', '// @ts-ignore\nexport const fact: string = 1;\n'],
    ['@ts-expect-error', '// @ts-expect-error: it is a number\nexport const fact: string = 1;\n'],
    ['@ts-nocheck', '// @ts-nocheck\nexport const fact: string = 1;\n'],
    ['biome-ignore', HIDDEN],
    ['biome-ignore-all', `// biome-ignore-all lint/suspicious/noConsole: the whole file\nconsole.log(1);\n`],
  ])('finds %s that is not on the list', (_, body) => {
    const said = repoWith({ [CODE]: body }).tool('ignores');
    expect(said.out).toMatch(/^NO\n/);
    expect(said.out).toContain(CODE);
    expect(said.ok).toBe(false);
  });
  it.each(['#[allow(dead_code)]', '#![allow(dead_code)]', '#[expect(dead_code, reason = "later")]'])(
    'finds %s in Rust',
    (line) => {
      const file = 'crates/core/src/lib.rs';
      const said = repoWith({ [file]: `${line}\nfn later() {}\n` }).tool('ignores');
      expect(said.out).toContain(file);
      expect(said.ok).toBe(false);
    },
  );

  it('lets an ignore through that is on the list with its reason', () => {
    const said = repoWith({ [CODE]: HIDDEN, [LIST]: list(1, PLACE) }).tool('ignores');
    expect(said).toEqual({ ok: true, out: 'No check is switched off without a reason.\n' });
  });
  it('wants a real reason on the list', () => {
    const said = repoWith({ [CODE]: HIDDEN, [LIST]: list(1, { ...PLACE, reason: 'because' }) }).tool('ignores');
    expect(said.out).toContain(CODE);
    expect(said.ok).toBe(false);
  });
  it('finds a second ignore that hides behind the first one', () => {
    const said = repoWith({ [CODE]: HIDDEN + HIDDEN, [LIST]: list(1, PLACE) }).tool('ignores');
    expect(said.ok).toBe(false);
  });

  /** A branch that starts at this list on main. */
  const fromMain = (most: number, ...places: Place[]): Repo => {
    const repo = repoWith({ [CODE]: HIDDEN, [LIST]: list(most, ...places) }).commit('What main has');
    repo.git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    return repo;
  };
  it('lets the list get shorter', () => {
    const repo = fromMain(1, PLACE).write({ [LIST]: list(0), [CODE]: HONEST[CODE] ?? '' });
    expect(repo.tool('ignores').ok).toBe(true);
  });
  it('refuses a list that allows more than on main', () => {
    const said = fromMain(1, PLACE)
      .write({ [LIST]: list(2, PLACE) })
      .tool('ignores');
    expect(said.out).toContain('only get shorter');
    expect(said.ok).toBe(false);
  });
  it('refuses one more place on the list, though the number stays', () => {
    const file = 'packages/memory/domain/other.ts';
    const said = fromMain(2, PLACE)
      .write({ [file]: HIDDEN, [LIST]: list(2, PLACE, { ...PLACE, file }) })
      .tool('ignores');
    expect(said.out).toMatch(/^NO\n/);
    expect(said.ok).toBe(false);
  });
});
