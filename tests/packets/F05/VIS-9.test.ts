// VIS-9: icons come by meaning from design/icons.json.
//
// The function to build, in tools/repo/design.ts: iconFaults(files: Record<string, string>): string[]
// Each fault is a line that begins with "path:line".
// - No import of an icon package outside packages/tokens: not @mingcute, and no other set either. packages/tokens holds the few icons we use, by what they mean.
// - No icon name of MingCute, the right side of design/icons.json, anywhere else in code. <Icon name="house" /> is right, "home-4-fill" isn't.
//
// The second half of the rule isn't here yet: 20 connections with and without an icon of their own. It needs the part that draws a connection, which F22 makes.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { filesIn, fileWith, HERE, LINE, lookWith } from './built.ts';

const iconFaults = lookWith('iconFaults');
const WEB = 'packages/blocks/tasks/web/row.tsx';
const PHONE = 'packages/blocks/tasks/mobile/row.tsx';
const { meaning } = JSON.parse(readFileSync(join(HERE, 'design/icons.json'), 'utf8')) as {
  meaning: Record<string, string>;
};

const PLANTS: [what: string, file: string, line: string][] = [
  ['MingCute on the web', WEB, "import HomeIcon from '@mingcute/react/core-filled/home-4';"],
  ['MingCute on the phone', PHONE, "import { Home4FillIcon } from '@mingcute/react-native';"],
  ['MingCute in the kit itself', 'packages/ui-web/icon.tsx', "import { Home4FillIcon } from '@mingcute/react';"],
  ['MingCute, loaded later', WEB, "export const load = () => import('@mingcute/react');"],
  ['MingCute, passed on', WEB, "export { Home4FillIcon } from '@mingcute/react';"],
  ['Lucide', WEB, "import { House } from 'lucide-react';"],
  ['Lucide on the phone', PHONE, "import { House } from 'lucide-react-native';"],
  ['React Icons', WEB, "import { FaHome } from 'react-icons/fa';"],
  ['Heroicons', WEB, "import { HomeIcon } from '@heroicons/react/24/solid';"],
  ['Tabler', WEB, "import { IconHome } from '@tabler/icons-react';"],
  ['Phosphor', WEB, "import { House } from '@phosphor-icons/react';"],
  ["Expo's icons", PHONE, "import { Ionicons } from '@expo/vector-icons';"],
  ["an icon by MingCute's name", WEB, 'export const Row = () => <Icon name="home-4-fill" />;'],
  ["an icon by MingCute's name, in a list", WEB, "export const row = { icon: 'attachment-fill' };"],
  [
    "an icon by MingCute's name, in a manifest",
    'packages/blocks/tasks/manifest.ts',
    "export const tasks = { icon: 'task-fill' };",
  ],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['an icon by what it means', WEB, 'export const Row = () => <Icon name="house" />;'],
  ['a meaning in a manifest', 'packages/blocks/tasks/manifest.ts', "export const tasks = { icon: 'list-checks' };"],
  ['our own list', 'packages/ui-web/icon.tsx', "import { ICONS } from '@app/tokens/web';"],
  [
    'colors that end in "fill"',
    WEB,
    'export const Row = () => <p className="bg-fill hover:bg-fill-hover border-bad-fill" />;',
  ],
  ['a comment', WEB, "// MingCute calls it home-4-fill, from '@mingcute/react'."],
  [
    'the tokens themselves',
    'packages/tokens/web/generated.ts',
    "import Home4Icon from '@mingcute/react/core-filled/home-4';",
  ],
  ['the list of the tokens', 'packages/tokens/gen.ts', "export const house = 'home-4-fill';"],
];

describe('VIS-9', () => {
  it('finds nothing in the code of this repo', async () => {
    const files = filesIn('apps', 'packages', 'services', 'products');
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(await iconFaults(files)).toEqual([]);
  });
  it.each(PLANTS)('finds %s', async (_, file, line) => {
    const faults = await iconFaults({ [file]: fileWith(line) });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await iconFaults({ [file]: fileWith(line) })).toEqual([]);
  });
  it("knows every one of MingCute's names in icons.json", async () => {
    const names = [...new Set(Object.values(meaning))];
    const faults = await iconFaults({ [WEB]: names.map((name) => `export const a = '${name}';`).join('\n') });
    expect(faults).toHaveLength(names.length);
  });
  it('lets every meaning in icons.json through', async () => {
    const lines = Object.keys(meaning).map((name) => `<Icon name="${name}" />`);
    expect(await iconFaults({ [WEB]: lines.join('\n') })).toEqual([]);
  });
});
