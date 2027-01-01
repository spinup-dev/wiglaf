// Faults: results that CI signs and that aren't so.
//   tools/ci/group.ts:92      whatever lies in test-results/pictures.jsonl is taken for a result of this packet. For one without pictures nobody
//                             takes the old file away (tools/gate/later.ts:42). So a packet's own code can write "LOOK-K12 passes" into it
//   tools/ci/group.ts:95      LOOK-<id> is among the known names, so a builder's run may say it too, before anyone has had a second look
//   tools/ci/group.ts:98      isBroken looks at every line, also those that another packet left there. So K12 is opened again for a picture of B09
//   build/lib.mjs:132         a file whose name only begins with "generated" doesn't make a result old, though it's written by hand
import { chmodSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KEY, quickRepo, together } from '../bot.ts';
import { type Env, json, Repo } from '../help.ts';
import { ACT_1, BUILT } from '../packages.ts';

const TEST = 'tests/packets/K12/ACT-1.test.ts';
const idsOf = (lines: { id: string }[]): string[] => lines.map((line) => line.id);

describe('the second look', () => {
  const tested = { [TEST]: ACT_1, 'build/ledger.json': json({ merged: ['K12-tests'] }) };
  it.concurrent('is never said to be done by the code of the packet', async () => {
    const repo = quickRepo(tested);
    const says = `import { appendFileSync, mkdirSync } from 'node:fs';

mkdirSync('test-results', { recursive: true });
appendFileSync('test-results/pictures.jsonl', '{"id":"LOOK-K12","status":"pass"}\\n');
`;
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': says + BUILT });
    const { group, lines } = await together(repo);
    expect(group.bad).toEqual([]);
    expect(idsOf(lines)).toEqual(['ACT-1']);
  });
  it.concurrent('is never said to be done by a test with that name', async () => {
    const LOOK = "import { expect, it } from 'vitest';\n\nit('was looked at', () => {\n  expect(1).toBe(1);\n});\n";
    const repo = quickRepo({ ...tested, 'tests/packets/K12/LOOK-K12.test.ts': LOOK });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    expect(idsOf((await together(repo)).lines)).toEqual(['ACT-1']);
  });
});

/** In place of the browser: the pictures of B09 fail. */
const BROWSER = `#!${process.execPath}
const fs = require('node:fs');
fs.mkdirSync('test-results', { recursive: true });
fs.writeFileSync('test-results/pictures.jsonl', '{"id":"PIC-Usage-dark","status":"fail"}\\n');
process.exitCode = 1;
`;
it.concurrent('a packet is not opened again for what was found in another one of the group', async () => {
  const merged = ['B09-build', 'B09-tests', 'K12-build', 'K12-tests'];
  const repo = quickRepo({
    [TEST]: ACT_1,
    'packages/audit/index.ts': BUILT,
    'tests/visual/playwright.config.ts': '// the real one starts a browser\n',
    'build/ledger.json': json({ merged }),
  });
  for (const id of ['B09', 'K12'])
    repo.branch(`ready/${id}-check`, { [`tests/packets/${id}/found/LOOK.md`]: '- One\n' });
  const program = 'tests/node_modules/.bin/playwright';
  repo.remove('tests/node_modules').write({ [program]: BROWSER, '../browsers/chromium/there': '' });
  chmodSync(join(repo.root, program), 0o755);
  const node = repo.node.bind(repo);
  repo.node = (args: string[], env: Env = {}) =>
    node(args, { ...env, PLAYWRIGHT_BROWSERS_PATH: join(repo.top, 'browsers') });
  const { group } = await together(repo);
  expect(group.good).toHaveLength(2);
  expect(group.reopen).toEqual(['B09']);
});

it.concurrent.each(['ids.ts', 'generated-ids.ts'])('a result gets old when packages/audit/%s changes', async (name) => {
  const path = `packages/audit/${name}`;
  const repo = new Repo().onMain({ [path]: 'export const first = 1;\n' });
  const env = { RESULTS_KEY: KEY };
  expect(await repo.node(['build/record.mjs', 'ACT-1', 'pass', 'K12'], env)).toMatchObject({ ok: true });
  const line = repo.read('build/results.jsonl');
  repo.remove('build/results.jsonl').onMain({ [path]: 'export const first = 2;\n' });
  repo.write({ 'build/results.jsonl': line });
  expect((await repo.node(['build/progress.mjs'], env)).out).toContain('"old":1');
});
