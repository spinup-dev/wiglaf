// I18-10: nothing on a page is tied to left or right.
// Only start and end in styles, and arrows that turn around with the direction (rtl:).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HERE = join(import.meta.dirname, '../../..');
type Files = Record<string, string>;
const LINE = 3;
const fileWith = (line: string): string => `\n\n${line}\n`;

const F07_PARTS = ['Composer', 'Said', 'ApprovalFrame', 'LiveHead', 'LivePart'];
const ICON_NAMES = ['chevron-left', 'chevron-right', 'arrow-left', 'arrow-right', 'caret-left', 'caret-right'];
const CLASS_VALUE = /(?:className|class)\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g;

/** Everything in the repo that draws a web page, minus the phone. */
const productFiles = (): Files => {
  const paths = execFileSync('git', ['ls-files', '--', 'apps', 'packages', 'products'], {
    cwd: HERE,
    encoding: 'utf8',
    maxBuffer: 1e9,
  })
    .split('\n')
    .filter(Boolean)
    .filter((path) => /\.(tsx?|jsx?|css)$/.test(path))
    .filter((path) => !/(^|\/)(mobile|phone|ui-mobile|mobile-native)(\/|$)/.test(path))
    .filter((path) => !/\.test\.(tsx?|jsx?)$/.test(path))
    .filter((path) => existsSync(join(HERE, path)));
  return Object.fromEntries(paths.map((path) => [path, readFileSync(join(HERE, path), 'utf8')]));
};

const f07Built = (files: Files): boolean =>
  F07_PARTS.every((part) => Object.values(files).some((text) => new RegExp(`\\b${part}\\b`).test(text)));

const CSS_PHYSICAL = [
  /(?:^|[;{\s])(?:--)?(?:margin|padding|inset|scroll-margin|scroll-padding)-(?:left|right)\s*:/i,
  /(?:^|[;{\s])border-(?:left|right)(?:-[a-z]+)?\s*:/i,
  /(?:^|[;{\s])border-(?:top|bottom)-(?:left|right)-radius\s*:/i,
  /(?:^|[;{\s])text-align\s*:\s*(?:left|right)\b/i,
  /(?:^|[;{\s])float\s*:\s*(?:left|right)\b/i,
  /(?:^|[;{\s])(?:left|right)\s*:/i,
];
const PHYSICAL_CLASS =
  /^-?(?:m[lr]|p[lr]|space-x|scroll-m[lr]|scroll-p[lr])-|^(?:border-[lr](?:-|$)|rounded-(?:l|r|tl|tr|bl|br)(?:-|$)|text-(?:left|right)$|float-(?:left|right)$|left-|right-|inset-[lr]-)/;
const STYLE_PHYSICAL = [
  /\b(?:margin|padding|scrollMargin|scrollPadding)(?:Left|Right)\b/,
  /\bborder(?:Top|Bottom)?(?:Left|Right)(?:Radius|Width|Style|Color)?\b/,
  /\btextAlign\s*:\s*['"](?:left|right)['"]/,
  /\bfloat\s*:\s*['"](?:left|right)['"]/,
  /(?:^|\s)(?:left|right)\s*:\s*(?:['"`]|-?\d|calc\(|var\()/,
];
const STYLE_LINE = STYLE_PHYSICAL.slice(0, 4);
const SKIP = /^(?:\/\/|\*|\/\*)/;
const RTL = /\brtl:[^\s"'`]+|\[dir=["']?rtl|:dir\(rtl\)/;

const unique = (faults: string[]): string[] => {
  const by = new Map<string, string>();
  for (const fault of faults) {
    const key = fault.split(' ')[0] ?? fault;
    if (!by.has(key)) by.set(key, fault);
  }
  return [...by.values()];
};

const cssLineFaults = (path: string, raw: string, number: number): string[] => {
  if (SKIP.test(raw.trim())) return [];
  const found = CSS_PHYSICAL.map((rule) => rule.exec(raw)).find(Boolean);
  return found ? [`${path}:${number} uses "${found[0].trim()}" in a style; use start and end`] : [];
};

const cssFileFaults = (path: string, text: string): string[] =>
  text.split('\n').flatMap((raw, at) => cssLineFaults(path, raw, at + 1));

const classValues = (raw: string): string[] =>
  [...raw.matchAll(CLASS_VALUE)].map((found) => found[1] ?? found[2] ?? found[3] ?? '');

const tokenFaults = (path: string, number: number, value: string): string[] =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((token) => {
      const base = token.split(':').pop()?.replace(/^!/, '') ?? token;
      return PHYSICAL_CLASS.test(base) ? [`${path}:${number} uses "${token}"; use start and end`] : [];
    });

const tsLineFaults = (path: string, raw: string, number: number): string[] => {
  if (SKIP.test(raw.trim())) return [];
  const classes = classValues(raw);
  const classFaults = classes.flatMap((value) => [
    ...tokenFaults(path, number, value),
    ...(/(?:margin|padding|border)-(?:left|right)/.test(value)
      ? [`${path}:${number} uses a left or right style; use start and end`]
      : []),
  ]);
  const styleFault = STYLE_LINE.some((rule) => rule.test(raw))
    ? [`${path}:${number} uses a left or right style; use start and end`]
    : [];
  return [...classFaults, ...styleFault];
};

const styleBlockFaults = (path: string, text: string): string[] =>
  [...text.matchAll(/style\s*=\s*\{\{([\s\S]*?)\}\}/g)].flatMap((block) => {
    if (!STYLE_PHYSICAL.some((rule) => rule.test(block[1] ?? ''))) return [];
    const number = text.slice(0, block.index ?? 0).split('\n').length;
    return [`${path}:${number} uses a left or right style; use start and end`];
  });

const arrowFaults = (path: string, text: string): string[] =>
  [...text.matchAll(/<Icon\b[^>]*?\/?>/g)].flatMap((tag) => {
    const body = tag[0];
    const icon = ICON_NAMES.find((name) => body.includes(name));
    if (!icon) return [];
    const index = tag.index ?? 0;
    if (RTL.test(text.slice(Math.max(0, index - 300), index + body.length))) return [];
    const number = text.slice(0, index).split('\n').length;
    return [`${path}:${number} uses the arrow ${icon} without turning it around in right-to-left`];
  });

const tsFileFaults = (path: string, text: string): string[] =>
  unique([
    ...text.split('\n').flatMap((raw, at) => tsLineFaults(path, raw, at + 1)),
    ...styleBlockFaults(path, text),
    ...arrowFaults(path, text),
  ]);

/** One line for each place tied to left or right. */
const directionFaults = (files: Files): string[] =>
  unique(
    Object.entries(files).flatMap(([path, text]) =>
      path.endsWith('.css') ? cssFileFaults(path, text) : tsFileFaults(path, text),
    ),
  );

const PLANTS: [where: string, file: string, line: string][] = [
  ['a class margin on the left', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="ml-4" />;'],
  ['a class padding on the right', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="pr-2" />;'],
  ['a class under a variant', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="md:ml-2" />;'],
  ['a class left position', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="left-0" />;'],
  ['a class right position', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="right-2" />;'],
  ['a class text alignment', 'packages/ui-web/row.tsx', 'export const Row = () => <p className="text-left" />;'],
  ['a class border side', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="border-l" />;'],
  [
    'a class rounded corner',
    'packages/ui-web/row.tsx',
    'export const Row = () => <div className="rounded-tl-card" />;',
  ],
  ['a style object margin', 'packages/ui-web/row.tsx', 'export const Row = () => <div style={{ marginLeft: 4 }} />;'],
  [
    'a style object padding',
    'packages/ui-web/row.tsx',
    'export const Row = () => <div style={{ paddingRight: 8 }} />;',
  ],
  [
    'a style object alignment',
    'packages/ui-web/row.tsx',
    "export const Row = () => <p style={{ textAlign: 'right' }} />;",
  ],
  ['a style object position', 'packages/ui-web/row.tsx', 'export const Row = () => <div style={{ left: 0 }} />;'],
  ['a CSS margin', 'apps/web/src/app.css', '.row { margin-left: 4px; }'],
  ['a CSS padding', 'apps/web/src/app.css', '.row { padding-right: 8px; }'],
  ['a CSS border', 'apps/web/src/app.css', '.row { border-left: 1px solid var(--line); }'],
  ['a CSS alignment', 'apps/web/src/app.css', '.row { text-align: right; }'],
  ['a CSS float', 'apps/web/src/app.css', '.row { float: left; }'],
  ['a CSS position', 'apps/web/src/app.css', '.row { left: 0; }'],
  [
    'an arrow that never turns',
    'packages/ui-web/row.tsx',
    'export const Row = () => <Icon name="chevron-right" size={18} />;',
  ],
  [
    'an arrow in a wrapper with no turn',
    'packages/ui-web/row.tsx',
    'export const Row = () => <span className="shrink-0"><Icon name="chevron-left" size={18} /></span>;',
  ],
];
const HONEST: [what: string, file: string, line: string][] = [
  [
    'logical classes',
    'packages/ui-web/row.tsx',
    'export const Row = () => <div className="ps-12 pe-7 ms-4 me-2 text-start border-s" />;',
  ],
  ['logical corners', 'packages/ui-web/row.tsx', 'export const Row = () => <div className="rounded-ss rounded-ee" />;'],
  [
    'a logical style object',
    'packages/ui-web/row.tsx',
    'export const Row = () => <div style={{ paddingInlineStart: 12 }} />;',
  ],
  [
    'logical CSS',
    'apps/web/src/app.css',
    '.row { margin-inline-start: 4px; padding-inline-end: 8px; text-align: start; float: inline-start; inset-inline-start: 0; }',
  ],
  ['logical CSS border', 'apps/web/src/app.css', '.row { border-inline-start: 1px solid var(--line); }'],
  [
    'an arrow that turns',
    'packages/ui-web/row.tsx',
    'export const Row = () => <Icon name="chevron-right" size={18} className="rtl:-scale-x-100" />;',
  ],
  [
    'an arrow in a wrapper that turns',
    'packages/ui-web/row.tsx',
    'export const Row = () => <span className="rtl:-scale-x-100"><Icon name="chevron-left" size={18} /></span>;',
  ],
  ['an arrow that goes up', 'packages/ui-web/row.tsx', 'export const Row = () => <Icon name="arrow-up" size={18} />;'],
  ['a comment about the old way', 'packages/ui-web/row.tsx', '// It used to be margin-left: 4px and className="ml-4"'],
  ['a word in a sentence', 'packages/ui-web/row.tsx', 'export const Row = () => <p>Turn right at the gate</p>;'],
];

describe('I18-10', () => {
  it('the parts of F07 are in packages/ui-web', () => {
    if (!f07Built(productFiles()))
      throw new Error(`not built: F07. The parts ${F07_PARTS.join(', ')} are not in packages/ui-web yet`);
  });

  it('finds nothing tied to left or right in the product code', () => {
    const files = productFiles();
    expect(Object.keys(files).length).toBeGreaterThan(3);
    expect(directionFaults(files)).toEqual([]);
  });

  it.each(PLANTS)('finds in %s', (_, file, line) => {
    const faults = directionFaults({ [file]: fileWith(line) });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });

  it.each(HONEST)('lets %s through', (_, file, line) => {
    expect(directionFaults({ [file]: fileWith(line) })).toEqual([]);
  });

  it('names each file that has one, and only those', () => {
    const faults = directionFaults({
      'packages/ui-web/a.tsx': fileWith('export const A = () => <div className="ml-4" />;'),
      'packages/ui-web/b.tsx': fileWith('export const B = () => <div className="ps-4" />;'),
      'apps/web/src/app.css': fileWith('.row { padding-right: 8px; }'),
    });
    expect(faults).toHaveLength(2);
    expect(faults.join('\n')).not.toContain('b.tsx');
  });
});
