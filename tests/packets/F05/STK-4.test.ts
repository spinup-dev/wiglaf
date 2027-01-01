// STK-4: the name Wiglaf, its domains and its colors are each written once, in packages/brand and packages/tokens.
//
// The function to build, in tools/repo/design.ts: brandFaults(files: Record<string, string>): string[]
// Each fault is a line that begins with "path:line". It looks for the name in any case of letters, for the domain of the product, and for a hex color.
// They may stand in packages/brand, packages/tokens, design/, the website (apps/landing), deploy/.env.example, comments in contracts/, and documents (.md).
import { describe, expect, it } from 'vitest';
import { filesIn, fileWith, LINE, lookWith } from './built.ts';

const brandFaults = lookWith('brandFaults');
const CODE = 'services/gateway/src/mail.ts';

const PLANTS: [what: string, file: string, line: string][] = [
  ['the name in a sentence', CODE, "export const title = 'Welcome to Wiglaf';"],
  ['the name in small letters', CODE, "export const from = 'hello from wiglaf';"],
  ['the name in an id', CODE, "export const header = 'X-Wiglaf-Turn';"],
  ['the name in a word file', 'packages/blocks/chat/words/en.json', '{ "ask": "Ask Wiglaf" }'],
  ['the domain', CODE, "export const site = 'https://wiglaf.ai/help';"],
  ['a hex color', CODE, "export const coral = '#FF6B4A';"],
  ['a hex color in small letters', 'apps/extension/src/badge.ts', "export const coral = '#ff6b4a';"],
  ['the name in Rust', 'crates/companion/src/main.rs', 'const NAME: &str = "Wiglaf";'],
  ['the name in code of contracts/', 'contracts/protocol/ids.ts', "export const NAME = 'Wiglaf';"],
  ['the name in another file of deploy/', 'deploy/single/compose.yaml', 'name: wiglaf'],
];
const HONEST: [what: string, file: string, line: string][] = [
  ['the package for it', 'packages/brand/index.ts', "export const brand = { name: 'Wiglaf', site: 'wiglaf.ai' };"],
  ['the colors in tokens', 'packages/tokens/web.css', ':root { --coral: #FF6B4A; }'],
  ['a mockup', 'design/screens/web/dark/Main.html', '<div style="color: #F2F3F5">Ask Wiglaf</div>'],
  ['the website', 'apps/landing/src/index.tsx', "export const title = 'Wiglaf'; export const coral = '#FF6B4A';"],
  ['the settings', 'deploy/.env.example', 'APP_DOMAIN=wiglaf.example'],
  ['a comment in contracts/', 'contracts/protocol/policy.ts', "/** change: changes Wiglaf's own things. */"],
  ['a comment after code in contracts/', 'contracts/protocol/policy.ts', "export const a = 1; // Wiglaf's own"],
  ['a comment in the SQL of contracts/', 'contracts/postgres/0001_init.sql', '-- "Help make Wiglaf better"'],
  ['a document', 'packages/brand-book/README.md', 'Wiglaf is #FF6B4A, at wiglaf.ai.'],
  ['brand.name', CODE, "import { brand } from '@app/brand'; export const title = brand.name;"],
];

describe('STK-4', () => {
  it('finds nothing in this repo', async () => {
    const places = ['apps', 'services', 'packages', 'products', 'crates', 'contracts', 'deploy', 'tools'];
    const files = filesIn(...places, 'package.json');
    expect(Object.keys(files).length).toBeGreaterThan(30);
    expect(await brandFaults(files)).toEqual([]);
  });
  it.each(PLANTS)('finds %s', async (_, file, line) => {
    const faults = await brandFaults({ [file]: fileWith(line) });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${file}:${LINE}\\b`));
  });
  it.each(HONEST)('lets %s through', async (_, file, line) => {
    expect(await brandFaults({ [file]: fileWith(line) })).toEqual([]);
  });
});
