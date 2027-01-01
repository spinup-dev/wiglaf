// VIS-2: colors, sizes and fonts come only from tokens.
//
// The function to build, in tools/repo/design.ts: styleFaults(files: Record<string, string>): string[]
// It looks at files in a folder called web or mobile, in apps/, and in the two kits, packages/ui-web and packages/ui-mobile. Each fault is a line that begins with "path:line".
// - No color written out: #hex, rgb(), hsl(), oklch(), in a style, a class or a prop.
// - No pixel size: in CSS, in a style prop, in StyleSheet.create, or as a class with its value in brackets. 0 and 1 are fine, and so is a number that's no size, such as zIndex.
// - No font by name.
// packages/tokens is where they are made, so nothing in there is a fault.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesIn, fileWith, HERE, LINE, lookWith } from './built.ts';

const styleFaults = lookWith('styleFaults');
const WEB = 'packages/blocks/tasks/web/row.tsx';
const PHONE = 'packages/blocks/tasks/mobile/row.tsx';
const APP = 'apps/web/src/bar.tsx';
const CSS = 'apps/web/src/app.css';

const PLANTS: [what: string, file: string, line: string][] = [
  ['a hex color in a style', WEB, "export const Row = () => <p style={{ color: '#FF6B4A' }} />;"],
  ['a short hex color', APP, "export const Bar = () => <p style={{ background: '#fff' }} />;"],
  ['a hex color in a prop', WEB, 'export const Row = () => <path fill="#9a9fa9" />;'],
  ['rgb()', WEB, "export const Row = () => <p style={{ color: 'rgb(255, 107, 74)' }} />;"],
  ['rgba()', PHONE, "export const scrim = { backgroundColor: 'rgba(0,0,0,.4)' };"],
  ['hsl()', CSS, '.bar { color: hsl(11 100% 64%); }'],
  ['oklch()', CSS, '.bar { color: oklch(0.7 0.2 30); }'],
  ['a hex color in a class', WEB, 'export const Row = () => <p className="text-[#fff]" />;'],
  ['a height in brackets', WEB, 'export const Row = () => <p className="flex h-[36px]" />;'],
  ['a letter size in brackets', APP, 'export const Bar = () => <p className="text-[14px]" />;'],
  ['a gap in brackets, only on a wide page', WEB, 'export const Row = () => <p className="md:gap-[10px]" />;'],
  ['a pixel size in a style', WEB, 'export const Row = () => <p style={{ height: 36 }} />;'],
  ['a pixel size in words', WEB, "export const Row = () => <p style={{ padding: '0 14px' }} />;"],
  ['a pixel size on the phone', PHONE, 'export const styles = StyleSheet.create({ row: { paddingTop: 12 } });'],
  ['a pixel size in CSS', CSS, '.bar { height: 36px; }'],
  ['a letter size in CSS', CSS, '.bar { font-size: 0.875rem; }'],
  ['a font in a style', WEB, "export const Row = () => <p style={{ fontFamily: 'Geist' }} />;"],
  ['a font in a class', WEB, 'export const Row = () => <p className="font-[Inter]" />;'],
  ['a font in CSS', CSS, '.bar { font-family: Inter, sans-serif; }'],
  ['a color in the kit of the web', 'packages/ui-web/controls/button.tsx', "export const coral = '#FF6B4A';"],
  [
    'a size in the kit of the phone',
    'packages/ui-mobile/controls/button.tsx',
    'export const box = { style: { height: 44 } };',
  ],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['classes with a number', WEB, 'export const Row = () => <p className="flex h-36 w-320 gap-10 px-14 text-ui" />;'],
  ['classes with a name', WEB, 'export const Row = () => <p className="bg-panel text-ink rounded-panel font-sans" />;'],
  [
    '0 and 1 in a style',
    WEB,
    'export const Row = () => <p style={{ flex: 1, minWidth: 0, top: 0, borderWidth: 1 }} />;',
  ],
  ['0 and 1 in CSS', CSS, '.bar { margin: 0; border-width: 1px; top: 0px; }'],
  [
    'numbers that are no size',
    WEB,
    'export const Row = () => <p style={{ zIndex: 10, opacity: 0.5, flexGrow: 2 }} />;',
  ],
  ['a size by its name', PHONE, 'export const Row = () => <View style={{ height: sizes.control.phone }} />;'],
  ['a share of the whole', WEB, "export const Row = () => <p style={{ width: '50%' }} />;"],
  ['a name from tokens.css', CSS, '.bar { color: var(--ink); font-family: var(--font-sans); }'],
  ['a link to a place on the page', WEB, 'export const Row = () => <a href="#add">Add</a>;'],
  ['a comment', WEB, '// It was #FF6B4A once, and 36px high in Inter.'],
  ['a number in a sentence', WEB, "export const size = 'The picture is 1440 by 900';"],
  ['the tokens themselves', 'packages/tokens/web/index.ts', "export const coral = '#FF6B4A';"],
  ['code that draws nothing', 'services/gateway/src/main.ts', "export const color = '#FF6B4A';"],
];

describe('VIS-2', () => {
  it('finds nothing in the code of this repo', async () => {
    const files = filesIn('apps', 'packages', 'services', 'products');
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(await styleFaults(files)).toEqual([]);
  });
  it.each(PLANTS)('finds %s', async (_, file, line) => {
    const faults = await styleFaults({ [file]: fileWith(line) });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await styleFaults({ [file]: fileWith(line) })).toEqual([]);
  });
});

/** The letter sizes of a mockup, without the pictures of something else in it. A small walk over its tags: the mockups are made by a program, so each one is closed. */
const sizesOf = (html: string): number[] => {
  const open: { isPicture: boolean }[] = [];
  const sizes: number[] = [];
  for (const [tag, slash, name = ''] of html.matchAll(/<(\/?)([a-z][\w-]*)[^>]*>/g)) {
    if (slash) {
      open.pop();
      continue;
    }
    const isPicture = open.at(-1)?.isPicture === true || / data-picture|data-part="system"/.test(tag);
    const size = /font-size: ([\d.]+)px/.exec(tag)?.[1];
    if (size && !isPicture) sizes.push(Number(size));
    if (!['meta', 'link', 'img', 'br', 'input', 'hr'].includes(name)) open.push({ isPicture });
  }
  return sizes;
};
describe('VIS-2, the mockups use no other letter size', () => {
  const tokens = JSON.parse(readFileSync(join(HERE, 'design/tokens.json'), 'utf8')) as {
    type: Record<string, [number, number, number] | string>;
  };
  const ours = new Set(Object.values(tokens.type).flatMap((style) => (typeof style === 'string' ? [] : [style[0]])));
  it.each(['web/dark', 'web/light', 'phone/dark', 'phone/light'])('%s', (place) => {
    const folder = join(HERE, 'design/screens', place);
    const odd = readdirSync(folder)
      .filter((file) => file.endsWith('.html'))
      .flatMap((file) =>
        sizesOf(readFileSync(join(folder, file), 'utf8'))
          .filter((size) => !ours.has(size))
          .map((size) => `${file} has letters of ${size} px`),
      );
    expect(odd).toEqual([]);
  });
});
