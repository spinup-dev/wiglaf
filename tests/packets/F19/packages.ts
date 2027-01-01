// The made-up packages of the small repo. audit is the one that K12 builds, parts holds a folder of K35 and a folder of its own.
import type { Files } from './help.ts';

export const manifest = (name: string, dependencies: Files = {}): string =>
  `${JSON.stringify({ name: `@app/${name}`, private: true, type: 'module', exports: { '.': './index.ts' }, dependencies }, null, 2)}\n`;

/** What F02 leaves for each package before anyone builds it. */
export const NOT_BUILT = `export const note = (what: string): string => {
  throw new Error(\`not built: K12, asked for \${what}\`);
};
`;
/** And what the builder of K12 makes of it. */
export const BUILT = `export const note = (what: string): string => \`noted: \${what}\`;
`;
export const ACT_1 = `// ACT-1: what was done is written down.
import { expect, it } from 'vitest';
import { note } from '../../../packages/audit/index.ts';

it('writes it down', () => {
  expect(note('a mail')).toBe('noted: a mail');
});
`;

export const PACKAGES: Files = {
  'packages/audit/index.ts': NOT_BUILT,
  'packages/audit/package.json': manifest('audit'),
  'packages/audit/README.md': '# audit\n\nWrites down what was done.\n',
  'packages/tokens/index.ts': 'export const gap = 4;\nexport const wide = 1440;\n',
  'packages/tokens/package.json': manifest('tokens'),
  'packages/tokens/README.md': '# tokens\n\nSizes and colors.\n',
  'packages/tokens/web.css': ':root { --gap: 4px; }\n',
  'packages/tokens/gen.ts':
    "export const make = (): Record<string, string> => ({ 'packages/tokens/web.css': ':root { --gap: 4px; }\\n' });\n",
  'packages/parts/index.ts': "export { dot } from './phone/index.ts';\n",
  'packages/parts/phone/index.ts': "export const dot = '.';\n",
  'packages/parts/package.json': manifest('parts'),
  'packages/parts/README.md': '# parts\n\nLive parts.\n',
  'tests/visual/lib/compare.ts': 'export const SCREEN = { px: 4, pixels: 0.015 };\n',
  'design/screens/web/dark/Usage.html': '<p data-part="page">Usage</p>\n',
};
