// COD-12: copied code stays under 2%.
// already true: the tools of F01 were written before this test, so its honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { type Files, greenRepo, lines, under } from './help.ts';

/** Code that has nothing in common with that of another seed. */
const own = (seed: string, count: number): string =>
  lines(count, (i) => {
    const name = `${seed}${i}`;
    const ways = [
      `export const ${name} = (a: number): number => a * ${i};`,
      `export type ${name.toUpperCase()} = { ${name}: string; at: ${i} };`,
      `export const ${name} = ['${name}', ${i}, { deep: '${seed}' }] as const;`,
      `export function ${name}(text: string): string {\n  return text.slice(${i}).trim();\n}`,
      `export class ${name.toUpperCase()} {\n  readonly ${name} = new Map<string, number>();\n}`,
    ];
    return ways[(i * seed.length + i * i) % ways.length] ?? '';
  });
const COPY = `export const price = (items: { cost: number; count: number }[], off: number): number => {
  let total = 0;
  for (const item of items) {
    const part = item.cost * item.count;
    if (part > 100) {
      total += part - off;
    } else {
      total += part;
    }
  }
  const rounded = Math.round(total * 100) / 100;
  return Math.max(rounded, 0);
};
`;
const RUST_COPY = `pub fn price(items: &[(u32, u32)], off: u32) -> u32 {
    let mut total = 0;
    for (cost, count) in items {
        let part = cost * count;
        if part > 100 {
            total += part - off;
        } else {
            total += part;
        }
    }
    let rounded = total / 100 * 100;
    if rounded > 9000 { 9000 } else { rounded }
}
`;
/** jscpd with the settings of the gate. Nothing when it passes. */
const copies = (files: Files): string => {
  const repo = greenRepo().write(files);
  const said = repo.bin('jscpd', '--config', 'build/rules/jscpd.json', 'packages', 'crates', 'tools');
  return said.ok ? '' : said.out;
};

describe('COD-12', () => {
  it('passes when nothing is copied', () => {
    expect(copies({ 'packages/a/domain/one.ts': COPY, 'packages/b/domain/two.ts': own('bee', 40) })).toBe('');
  });
  it('passes when what is copied is under 2%', () => {
    const files = {
      'packages/a/domain/one.ts': COPY,
      'packages/b/domain/two.ts': COPY,
      ...Object.fromEntries(
        ['ant', 'beetle', 'crow', 'dolphin', 'e', 'fo'].map((s) => [`packages/a/domain/${s}.ts`, own(s, 280)]),
      ),
    };
    expect(copies(files)).toBe('');
  });
  it('fails when a function stands in two packages', () => {
    const said = copies({ 'packages/a/domain/one.ts': COPY, 'packages/b/domain/two.ts': COPY });
    expect(said).toContain('packages/a/domain/one.ts');
    expect(said).toContain('packages/b/domain/two.ts');
  });
  it('fails when a component stands in two blocks', () => {
    const page = `${COPY}\nexport const Price = () => <p>{price([], 0)}</p>;\n`;
    expect(copies({ 'packages/blocks/a/web/index.tsx': page, 'packages/blocks/b/web/index.tsx': page })).not.toBe('');
  });
  it('fails when a function stands in two crates', () => {
    expect(copies({ 'crates/a/src/lib.rs': RUST_COPY, 'crates/b/src/lib.rs': RUST_COPY })).not.toBe('');
  });
  it('is part of pnpm gate', () => {
    const repo = greenRepo().write({ 'tools/small/main.ts': COPY, 'tools/small/half.ts': COPY });
    expect(under('copies', repo.gate().out)).toContain('tools/small/half.ts');
    expect(under('copies', greenRepo().gate().out)).toBe('');
  });
});
