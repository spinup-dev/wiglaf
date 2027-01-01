// Faults: the gate of a checker.
//   tools/gate/main.ts:120   "what a checker finds stops no checker" holds for .test.ts only. A found .spec.ts that fails makes the picture check
//                            red, so the checker of a screen can't hand in a fault in the browser
//   tools/gate/main.ts:137   LOOK.md is counted by lines. One line, eight times, is eight things tried
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

const looked = (say: (i: number) => string): string =>
  Array.from({ length: 8 }, (_, i) => `- ${say(i)}: \`node try.mjs\`\n`).join('');
/** In place of the browser: both pictures are right, and the test of the checker fails. */
const BROWSER = `#!${process.execPath}
const fs = require('node:fs');
const all = [['PIC-Usage-dark', 'pass'], ['PIC-Usage-light', 'pass'], ['wide', 'fail']];
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/pictures.jsonl', all.map(([id, status]) => JSON.stringify({ id, status }) + '\\n').join(''));
process.stdout.write('found/wide.spec.ts: too wide');
process.exitCode = 1;
`;

it.concurrent('a fault that a checker found in the browser can be handed in', async () => {
  const good = "import { expect, it } from 'vitest';\n\nit('holds', () => {\n  expect(1).toBe(1);\n});\n";
  const rules = ['USG-1.test.ts', 'USG-2.spec.ts', 'SUITE-block-usage.test.ts'];
  const repo = new Repo().onMain({
    'tests/visual/playwright.config.ts': '// the real one starts a browser\n',
    ...Object.fromEntries(rules.map((file) => [`tests/packets/B09/${file}`, good])),
  });
  const program = 'tests/node_modules/.bin/playwright';
  repo.branch('ready/B09-check', {
    'tests/packets/B09/found/LOOK.md': looked((i) => `Made it ${i} px wider`),
    'tests/packets/B09/found/wide.spec.ts': "throw new Error('too wide');\n",
  });
  repo.remove('tests/node_modules').write({ [program]: BROWSER, '../browsers/chromium/there': '' });
  chmodSync(join(repo.root, program), 0o755);
  const env = { GATE_BASE: 'origin/main', CI: '1', PLAYWRIGHT_BROWSERS_PATH: join(repo.top, 'browsers') };
  const { ok, out } = await repo.node(['tools/gate/main.ts', 'B09-check'], env);
  expect(out).toMatch(/ok {2}The tests of B09/);
  expect({ ok, out }).toMatchObject({ ok: true });
});
it.concurrent('the same line eight times is one thing tried', async () => {
  const repo = new Repo().onMain({ 'tests/packets/K12/ACT-1.test.ts': ACT_1, 'packages/audit/index.ts': BUILT });
  repo.branch('ready/K12-check', { 'tests/packets/K12/found/LOOK.md': looked(() => 'Asked it twice at once') });
  expect(await repo.gate('K12-check')).toMatchObject({ ok: false });
});
