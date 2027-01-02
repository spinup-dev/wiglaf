// Fault: tools/ci/group.ts:88-103. passes runs the gate with no job name (which checks no pictures), the Rust tests, and the vitest
// files of built packets, but never pictureFaults of a built packet. A branch that breaks a picture of a packet already on main goes
// in, and main stays red until the night.
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { quickRepo, together } from '../bot.ts';
import { type Env, json } from '../help.ts';

const BROWSER = `#!${process.execPath}
const fs = require('node:fs');
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/pictures.jsonl', '{"id":"PIC-Usage-dark","status":"fail"}\\n');
process.stdout.write('PIC-Usage-dark: differs\\n');
process.exitCode = 1;
`;

it.concurrent('a branch that breaks the picture of a built packet goes back', async () => {
  const good = "import { expect, it } from 'vitest';\n\nit('holds', () => {\n  expect(1).toBe(1);\n});\n";
  const repo = quickRepo({
    'tests/packets/B09/USG-1.test.ts': good,
    'packages/tokens/index.ts': 'export const gap = 4;\nexport const wide = 1440;\n',
    'tests/visual/playwright.config.ts': '// the real one starts a browser\n',
    'build/ledger.json': json({ merged: ['B09-build', 'B09-tests'] }),
  });
  repo.branch('ready/F05-build', { 'packages/tokens/index.ts': 'export const gap = 5;\nexport const wide = 1440;\n' });
  const program = 'tests/node_modules/.bin/playwright';
  repo.remove('tests/node_modules').write({ [program]: BROWSER, '../browsers/chromium/there': '' });
  chmodSync(join(repo.root, program), 0o755);
  const node = repo.node.bind(repo);
  repo.node = (args: string[], env: Env = {}) =>
    node(args, { ...env, PLAYWRIGHT_BROWSERS_PATH: join(repo.top, 'browsers') });
  const { group } = await together(repo);
  expect(group.good.map((one) => one.name)).not.toContain('ready/F05-build');
});
