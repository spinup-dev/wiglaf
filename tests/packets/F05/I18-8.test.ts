// I18-8: Hindi looks right. For Indian scripts no letters are pulled together, each line is at least 1.5 times as high as its letters,
// and the font has the weights that Geist has.
// already true: packages/tokens made its styles before this test was written.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HERE } from './built.ts';

const css = readFileSync(join(HERE, 'packages/tokens/web.css'), 'utf8');
const fonts = readFileSync(join(HERE, 'packages/tokens/fonts.css'), 'utf8');
const valuesIn = (block: string, kind: RegExp): [string, number][] =>
  [...block.matchAll(/--([\w-]+):\s*(-?[\d.]+)(?:em)?;/g)]
    .filter(([, name = '']) => kind.test(name))
    .map(([, name = '', value]) => [name, Number(value)]);
const hindi = /:lang\(hi\)[^{]*\{([^}]*)\}/.exec(css)?.[1] ?? '';
const LINES = /^text-.+--line-height$|^leading-/;
const SPACING = /--letter-spacing$/;
const textNames = (block: string): string[] =>
  [...new Set([...block.matchAll(/--(text-[a-z0-9-]+?)(?:--[\w-]+)?:/g)].map((m) => m[1] ?? ''))].sort();

describe('I18-8', () => {
  it('speaks of every text style and every line height there is', () => {
    const all = /@theme \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(textNames(all).length).toBeGreaterThan(8);
    expect(textNames(hindi)).toEqual(textNames(all));
    expect(valuesIn(hindi, /^leading-/).map(([name]) => name)).toEqual(
      valuesIn(all, /^leading-/).map(([name]) => name),
    );
  });
  it('gives each line at least 1.5 times the height of its letters', () => {
    expect(valuesIn(hindi, LINES).filter(([, height]) => height < 1.5)).toEqual([]);
  });
  it('pulls no letters together', () => {
    expect(valuesIn(hindi, SPACING).filter(([, spacing]) => spacing < 0)).toEqual([]);
  });
  it('has a font for it, in the weights of Geist', () => {
    const faces = [...fonts.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1] ?? '');
    const weightsOf = (family: string) =>
      faces.filter((face) => face.includes(`'${family}'`)).map((face) => /font-weight: ([\d ]+)/.exec(face)?.[1]);
    expect(weightsOf('Noto Sans Devanagari')).toContain(weightsOf('Geist')[0]);
    expect(css).toMatch(/--font-sans: 'Geist', 'Noto Sans Devanagari'/);
  });
});
