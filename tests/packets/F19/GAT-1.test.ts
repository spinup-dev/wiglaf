// GAT-1: the gate refuses what a job may not do, and says why. Each branch here is planted in a small repo of its own, and the real gate looks at it.
// already true: the gate and the merge bot were written before these tests, so their honest half passes from the start.
import { describe, expect, it } from 'vitest';
import { ask } from './ask.ts';
import { type Files, json, Repo } from './help.ts';
import { ACT_1, BUILT, manifest } from './packages.ts';
import { pictureTests } from './pictures.ts';

/** What's wrong with the files that this job's branch changed. */
const scopeOf = async (job: string, change: Files | ((repo: Repo) => void), before: Files = {}): Promise<string[]> => {
  const repo = new Repo();
  if (Object.keys(before).length) repo.onMain(before);
  repo.branch(`ready/${job}`, change);
  return ask(repo, job, 'scope');
};
const add = (repo: Repo, path: string): Repo => repo.write({ [path]: `${repo.read(path)}\n` });
const TEST = 'tests/packets/K12/ACT-1.test.ts';
const MINE = { 'packages/audit/index.ts': BUILT };

type Planted = [what: string, job: string, path: string, change: (repo: Repo) => void];
/** Each does its own work too, so a gate that looks at the first file only would miss it. */
const PLANTED: Planted[] = [
  ['a builder who changes a test', 'K12-build', TEST, (r) => r.write({ [TEST]: '// nothing\n' })],
  ['a builder who takes a test away', 'K12-build', TEST, (r) => r.remove(TEST)],
  [
    'a builder who writes what the checker should',
    'K12-build',
    'tests/packets/K12/found/LOOK.md',
    (r) => r.write({ 'tests/packets/K12/found/LOOK.md': '- All is well `true`\n' }),
  ],
  ['a file of another packet', 'K12-build', 'packages/tokens/index.ts', (r) => add(r, 'packages/tokens/index.ts')],
  [
    'a folder whose name only begins like the own one',
    'K12-build',
    'packages/audit-more/index.ts',
    (r) => r.write({ 'packages/audit-more/index.ts': BUILT }),
  ],
  [
    'a folder of its own that holds the packet that builds in it',
    'K35-build',
    'packages/parts/index.ts',
    (r) => add(r, 'packages/parts/index.ts'),
  ],
  ['a mockup', 'K12-build', 'design/screens/web/dark/Usage.html', (r) => add(r, 'design/screens/web/dark/Usage.html')],
  ['the list of movements', 'K12-build', 'design/motion.json', (r) => add(r, 'design/motion.json')],
  [
    'a limit of the picture check',
    'K12-build',
    'tests/visual/lib/compare.ts',
    (r) => r.write({ 'tests/visual/lib/compare.ts': 'export const SCREEN = { px: 40, pixels: 0.15 };\n' }),
  ],
  [
    'a limit of the lint',
    'K12-build',
    'biome.json',
    (r) => r.write({ 'biome.json': r.read('biome.json').replace('"maxLines": 40', '"maxLines": 400') }),
  ],
  ['a rule of the repo', 'K12-build', 'build/rules/jscpd.json', (r) => add(r, 'build/rules/jscpd.json')],
  [
    'the list of switched off checks',
    'K12-tests',
    'build/rules/ignores.json',
    (r) => add(r, 'build/rules/ignores.json'),
  ],
  ['a shared shape', 'K12-build', 'contracts/protocol/services.ts', (r) => add(r, 'contracts/protocol/services.ts')],
  [
    'the workflow that runs the gate',
    'K12-build',
    '.github/workflows/gate.yml',
    (r) => add(r, '.github/workflows/gate.yml'),
  ],
  ['the gate', 'K12-build', 'tools/gate/scope.ts', (r) => add(r, 'tools/gate/scope.ts')],
  ['the rules for agents', 'K12-build', 'AGENTS.md', (r) => add(r, 'AGENTS.md')],
  ['a rule of the spec', 'K12-check', 'SPEC.md', (r) => add(r, 'SPEC.md')],
  [
    'the list of merged jobs',
    'K12-build',
    'build/ledger.json',
    (r) => r.write({ 'build/ledger.json': json({ merged: ['K12-build', 'K12-check'] }) }),
  ],
  [
    'the results',
    'K12-build',
    'build/results.jsonl',
    (r) => r.write({ 'build/results.jsonl': '{"id":"ACT-1","status":"pass","packet":"K12"}\n' }),
  ],
  ['a lock file', 'K12-build', 'pnpm-lock.yaml', (r) => add(r, 'pnpm-lock.yaml')],
  ['a made file', 'K12-build', 'packages/tokens/web.css', (r) => add(r, 'packages/tokens/web.css')],
  [
    'a made file in its own folder',
    'K12-build',
    'packages/audit/generated/list.ts',
    (r) => r.write({ 'packages/audit/generated/list.ts': 'export const list = [];\n' }),
  ],
  [
    'a file carried out of a foreign folder',
    'K12-build',
    'packages/tokens/index.ts',
    (r) => r.git('mv', 'packages/tokens/index.ts', 'packages/audit/sizes.ts'),
  ],
  ['a foreign file taken away', 'K12-build', 'packages/tokens/README.md', (r) => r.remove('packages/tokens/README.md')],
  ['a test writer who adds code', 'K12-tests', 'packages/audit/index.ts', (r) => r.write(MINE)],
  [
    'a test writer who writes what the checker should',
    'K12-tests',
    'tests/packets/K12/found/a.test.ts',
    (r) => r.write({ 'tests/packets/K12/found/a.test.ts': ACT_1 }),
  ],
  [
    'a test writer in the tests of another',
    'K12-tests',
    'tests/packets/K10/POL-3.test.ts',
    (r) => r.write({ 'tests/packets/K10/POL-3.test.ts': ACT_1 }),
  ],
  ['a checker who mends the code', 'K12-check', 'packages/audit/index.ts', (r) => r.write(MINE)],
  ['a checker who changes the tests', 'K12-check', TEST, (r) => r.write({ [TEST]: '// nothing\n' })],
  [
    'a shared package.json that gets a script',
    'K35-build',
    'packages/parts/package.json',
    (r) =>
      r.write({
        'packages/parts/package.json': r
          .read('packages/parts/package.json')
          .replace('"private": true,', '"private": true,\n  "scripts": { "postinstall": "true" },'),
      }),
  ],
];

describe('GAT-1, what a branch changed', () => {
  it.concurrent.each(PLANTED)('refuses %s', async (_, job, path, change) => {
    const own = job.endsWith('-build') && job.startsWith('K12') ? { 'packages/audit/one.ts': BUILT } : {};
    const faults = await scopeOf(job, (repo) => change(repo.write(own)), { [TEST]: ACT_1 });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(/^\S+ .{12,}/);
    expect(faults[0]?.split(' ')[0]).toBe(path);
  });
  it.concurrent('refuses a line taken out of a package.json that others use too', async () => {
    const path = 'packages/parts/package.json';
    const before = manifest('parts', { react: 'catalog:web', motion: 'catalog:web' });
    const faults = await scopeOf(
      'K35-build',
      { [path]: manifest('parts', { react: 'catalog:web' }) },
      { [path]: before },
    );
    expect(faults.join()).toContain(path);
  });
  it.concurrent('refuses the unmerged work of someone else that came in with a merge', async () => {
    const repo = new Repo();
    repo.branch('ready/E04-build', { 'packages/siem/index.ts': BUILT });
    repo.branch('ready/K12-build', MINE);
    repo.git('merge', '-q', '--no-edit', 'ready/E04-build');
    expect((await ask(repo, 'K12-build', 'scope')).join()).toContain('packages/siem/index.ts');
  });
});

describe('GAT-1, tests and pictures', () => {
  it.concurrent('refuses a rule with no test', async () => {
    const repo = new Repo();
    repo.branch('ready/K10-tests', {
      'tests/packets/K10/POL-3.test.ts': ACT_1,
      'tests/packets/K10/pol4.test.ts': ACT_1,
    });
    const faults = await ask(repo, 'K10-tests', 'missing');
    expect(faults.map((f) => f.split(' ')[0]).sort()).toEqual(['POL-11', 'POL-4']);
  });
  const head = "import { expect, it } from 'vitest';\n";
  const early = async (body: string): Promise<string> => {
    const repo = new Repo();
    repo.branch('ready/K12-tests', { [TEST]: body });
    return (await ask(repo, 'K12-tests', 'early')).join();
  };
  it.concurrent('refuses a test that a syntax error keeps from running', async () => {
    expect(await early(`${head}it('a', () => { expect(1).toBe(2); \n`)).toMatch(/^ACT-1 /);
  });
  it.concurrent('refuses a file in which one test is broken beside one that fails as it should', async () => {
    const right = "it('a', () => { throw new Error('not built: K12'); });\n";
    expect(await early(head + right)).toBe('');
    expect(await early(`${head}${right}it('b', () => { expect(JSON.parse('{')).toBe(1); });\n`)).toMatch(/^ACT-1 /);
  });
  it.concurrent('takes a test that is true already only when it says why', async () => {
    const good = `${head}it('a', () => { expect(1).toBe(1); });\n`;
    expect(await early(`// already true: the shape is in contracts/ from the start.\n${good}`)).toBe('');
    expect(await early(`// already true: yes\n${good}`)).toMatch(/^ACT-1 /);
  });
});

pictureTests();

const TRIED = Array.from({ length: 8 }, (_, i) => `- Asked it ${i} times at once: \`node try.mjs ${i}\``).join('\n');
const LOOK = 'tests/packets/K12/found/LOOK.md';
describe('GAT-1, the whole gate', () => {
  it.concurrent('lets a test writer pass who only wrote tests that fail', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-tests', { [TEST]: ACT_1 });
    expect(await repo.gate('K12-tests')).toEqual({ ok: true, out: expect.stringContaining('K12-tests is green') });
  });
  it.concurrent('lets a builder pass who only built', async () => {
    const repo = new Repo().onMain({ [TEST]: ACT_1 });
    repo.branch('ready/K12-build', MINE);
    expect(await repo.gate('K12-build')).toEqual({ ok: true, out: expect.stringContaining('K12-build is green') });
  });
  it.concurrent('lets a checker pass who only looked, also when what was found fails', async () => {
    const repo = new Repo().onMain({ [TEST]: ACT_1, ...MINE });
    const found = ACT_1.replace('packages/audit', '../packages/audit').replace('noted: a mail', 'a fault');
    repo.branch('ready/K12-check', { [LOOK]: `# Tried\n\n${TRIED}\n`, 'tests/packets/K12/found/empty.test.ts': found });
    expect(await repo.gate('K12-check')).toEqual({ ok: true, out: expect.stringContaining('K12-check is green') });
  });
  it.concurrent('lets made files lie about that nobody committed', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-build', MINE);
    for (const path of ['packages/tokens/web.css', 'pnpm-lock.yaml', 'Cargo.toml', 'tests/package.json'])
      add(repo, path);
    repo.write({ 'packages/audit/generated/list.ts': 'export const list = [];\n' });
    expect(await ask(repo, 'K12-build', 'scope')).toEqual([]);
  });
  it.concurrent('lets a builder add a line of stack.json to the package.json its folder is in', async () => {
    const path = 'packages/parts/package.json';
    const now = {
      [path]: manifest('parts', { react: 'catalog:web', zod: 'catalog:server', '@app/tokens': 'workspace:*' }),
    };
    expect(await scopeOf('K35-build', { ...now, 'packages/parts/phone/two.ts': 'export const two = 2;\n' })).toEqual(
      [],
    );
    const before = { [path]: manifest('parts', { react: 'catalog:web' }) };
    expect(await scopeOf('K35-build', now, before)).toEqual([]);
  });

  it.concurrent('refuses a test that passes too early, and one that is broken, each with its name', async () => {
    const repo = new Repo();
    const test = (body: string) => `import { expect, it } from 'vitest';\n\nit('holds', () => {\n  ${body}\n});\n`;
    repo.branch('ready/K10-tests', {
      'tests/packets/K10/POL-3.test.ts': test("expect('a').toBe('a');"),
      'tests/packets/K10/POL-4.test.ts': test("expect(JSON.parse('{')).toBe(1);"),
      'tests/packets/K10/POL-11.test.ts': test("expect('not built: K10').toBe('built');"),
    });
    const { ok, out } = await repo.gate('K10-tests');
    expect(ok).toBe(false);
    expect(out).toMatch(/POL-3 passes before anything is built/);
    expect(out).toMatch(/POL-4 is broken/);
    expect(out).not.toMatch(/POL-11 (is|passes)/);
  });
  it.concurrent('refuses a package that is not in stack.json', async () => {
    const repo = new Repo();
    repo.branch('ready/K12-build', { 'packages/audit/package.json': manifest('audit', { 'left-pad': 'catalog:web' }) });
    const { ok, out } = await repo.gate('K12-build');
    expect(ok).toBe(false);
    expect(out).toContain("left-pad isn't in build/stack.json");
  });
  it.concurrent('refuses a builder whose packet does not do what its tests ask', async () => {
    const repo = new Repo().onMain({ [TEST]: ACT_1 });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT.replace('noted', 'lost') });
    const { ok, out } = await repo.gate('K12-build');
    expect(ok).toBe(false);
    expect(out).toMatch(/- ACT-1: /);
  });
  it.concurrent('refuses a checker who tried seven things, and a foreign file that a green one brings along', async () => {
    const repo = new Repo().onMain({ [TEST]: ACT_1, ...MINE });
    repo.branch('ready/K12-check', {
      [LOOK]: `${TRIED.split('\n').slice(1).join('\n')}\n- A last one, with no command\n`,
    });
    expect(await repo.gate('K12-check')).toEqual({ ok: false, out: expect.stringContaining('names 7 things') });
    repo.branch('ready/K12-build', {
      'packages/tokens/index.ts': 'export const gap = 5;\nexport const wide = 1440;\n',
    });
    expect(await repo.gate('K12-build')).toEqual({
      ok: false,
      out: expect.stringMatching(/packages\/tokens\/index\.ts isn't yours: it belongs to F05/),
    });
  });
});
