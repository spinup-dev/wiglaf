// The first half of the merge bot: which branches pass together.
import { describe, expect, it } from 'vitest';
import { largestGood } from '../../../tools/ci/group.ts';
import { landWhatIsThere, planted, quickRepo, together } from './bot.ts';
import { ARJUN, json, Repo } from './help.ts';
import { ACT_1, BUILT } from './packages.ts';

const EIGHT = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
/** Runs it on made-up branches. A rule says when a set of them doesn't pass. */
const halve = async (all: string[], isBroken: (some: string[]) => boolean) => {
  const bad: string[] = [];
  const runs: string[][] = [];
  const test = (some: string[]) => {
    runs.push(some);
    return Promise.resolve(isBroken(some) ? `broken: ${some.join('')}` : undefined);
  };
  const good = await largestGood(all, test, (one, why) => bad.push(`${one} ${why.split(':')[0]}`));
  return { good: good.join(''), bad: bad.map((b) => b[0]).join(''), runs };
};

export const halvingTests = (): void => {
  describe('GAT-2, the largest set that passes', () => {
    it('takes all of them in one run when nothing is wrong', async () => {
      const { good, bad, runs } = await halve(EIGHT, () => false);
      expect({ good, bad, runs: runs.length }).toEqual({ good: 'abcdefgh', bad: '', runs: 1 });
    });
    it.each(EIGHT)('finds %s, the one bad of eight, in at most 7 runs', async (broken) => {
      const { good, bad, runs } = await halve(EIGHT, (some) => some.includes(broken));
      expect({ good, bad }).toEqual({ good: EIGHT.filter((one) => one !== broken).join(''), bad: broken });
      expect(runs.length).toBeLessThanOrEqual(2 * Math.log2(8) + 1);
    });
    it('gives back one of two that only fail together, wherever they stand', async () => {
      for (const one of EIGHT)
        for (const two of EIGHT.filter((other) => other > one)) {
          const { good, bad } = await halve(EIGHT, (some) => some.includes(one) && some.includes(two));
          expect({ good, bad }).toEqual({ good: EIGHT.filter((other) => other !== two).join(''), bad: two });
        }
    });
    it('gives all of them back when each is bad, and asks nothing when there are none', async () => {
      expect(await halve(['a', 'b', 'c'], (some) => some.length > 0)).toMatchObject({ good: '', bad: 'abc' });
      expect(await halve([], () => true)).toEqual({ good: '', bad: '', runs: [] });
    });
    it('never says that a set passes which it did not try', async () => {
      const ways = [['a', 'h'], ['b', 'c', 'd'], ['c'], ['e', 'f'], ['a', 'b']];
      const { good, runs } = await halve(EIGHT, (some) => ways.some((way) => way.every((one) => some.includes(one))));
      expect(runs.map((run) => run.join(''))).toContain(good);
      expect([...good].sort().join('')).toBe(good);
    });
  });
};

const JOBS = ['K12-tests', 'E04-tests', 'X03-tests', 'K28-tests', 'E07-tests', 'K30-tests', 'K10-tests', 'A05-tests'];
const names = (list: { name: string }[]): string[] => list.map((one) => one.name.replace('ready/', '')).sort();
const MAKER = (path: string) => `export const make = (): Record<string, string> => ({ '${path}': '// made\\n' });\n`;

const someAreBad = (): void => {
  it.concurrent('takes one of two green branches that only fail together, and main passes afterwards', async () => {
    const repo = quickRepo();
    repo.branch('ready/E04-tests', planted('E04-tests'));
    repo.branch('ready/K12-tests', planted('K12-tests', 'E04-tests'), { who: ARJUN });
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['E04-tests'], bad: ['K12-tests'] });
    expect(group.bad[0]?.why).toContain('K12-tests is broken');
    expect(await landWhatIsThere(repo)).toMatchObject({ ok: true });
    expect(repo.onRemote('ls-tree', '--name-only', '-r', 'main', 'planted/')).toBe('planted/E04-tests');
    expect(repo.onRemote('show', 'notes:gate/K12.md')).toContain('K12-tests is broken');
  });
  it.concurrent('finds the bad one of eight, and the rest go in', async () => {
    const repo = quickRepo();
    for (const job of JOBS) repo.branch(`ready/${job}`, planted(job, job === 'K10-tests' ? job : undefined));
    const { group, output } = await together(repo);
    const rest = JOBS.filter((job) => job !== 'K10-tests').sort();
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: rest, bad: ['K10-tests'] });
    expect(output).toBe('any=true\nmore=false\n');
    expect(await landWhatIsThere(repo)).toMatchObject({ ok: true });
    expect(JSON.parse(repo.onRemote('show', 'main:build/ledger.json'))).toEqual({ merged: rest });
    expect(repo.branches().sort()).toEqual(['main', 'notes']);
  });
  it.concurrent('sends nobody back while main itself is broken, and lets them in once it is mended', async () => {
    const repo = quickRepo(planted('main', 'main'));
    repo.branch('ready/E04-tests', planted('E04-tests'));
    repo.branch('ready/K12-tests', planted('K12-tests'));
    const first = await together(repo);
    expect({ good: first.group.good, bad: first.group.bad }).toEqual({ good: [], bad: [] });
    expect(first.output).toBe('any=false\nmore=false\n');
    repo.backToMain().onMain(planted('main'));
    const second = await together(repo);
    expect({ good: names(second.group.good), bad: second.group.bad }).toEqual({
      good: ['E04-tests', 'K12-tests'],
      bad: [],
    });
  });
  it.concurrent('takes the first of two that clash on a line', async () => {
    const repo = quickRepo();
    repo.branch('ready/E04-tests', { 'packages/tokens/README.md': '# tokens\n\nSizes.\n' });
    repo.branch('ready/K12-tests', { 'packages/tokens/README.md': '# tokens\n\nColors.\n' });
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['E04-tests'], bad: ['K12-tests'] });
    expect(group.bad[0]?.why).toMatch(/clashes.*packages\/tokens\/README\.md/);
  });
  it.concurrent('lets the others in when a bad one changed how made files are made', async () => {
    const repo = quickRepo();
    const other = repo.read('packages/tokens/gen.ts').replace('4px', '5px');
    repo.branch('ready/E04-tests', planted('E04-tests'));
    repo.branch('ready/F05-tests', { ...planted('F05-tests', 'F05-tests'), 'packages/tokens/gen.ts': other });
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['E04-tests'], bad: ['F05-tests'] });
  });
  it.concurrent('lets the others in when a bad one left made files behind', async () => {
    const repo = quickRepo();
    const maker = { 'packages/siem/gen.ts': MAKER('packages/siem/generated/list.ts') };
    repo.branch('ready/E04-tests', { ...planted('E04-tests', 'E04-tests'), ...maker });
    repo.branch('ready/K12-tests', planted('K12-tests'));
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['K12-tests'], bad: ['E04-tests'] });
  });
  it.concurrent('gives one back, and goes on, when two of them make the same file', async () => {
    const repo = quickRepo();
    const files = (name: string) => ({
      [`packages/${name}/gen.ts`]: MAKER('packages/generated.ts'),
      [`packages/${name}/index.ts`]: 'export const one = 1;\n',
      [`packages/${name}/README.md`]: `# ${name}\n`,
      [`packages/${name}/package.json`]: json({ name: `@app/${name}`, exports: './index.ts' }),
    });
    repo.branch('ready/E04-build', files('siem'));
    repo.branch('ready/K12-tests', files('audit-two'));
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['E04-build'], bad: ['K12-tests'] });
  });
};

const whoIsAsked = (): void => {
  it.concurrent('takes 8 at most, and says that there are more', async () => {
    const repo = quickRepo();
    for (const job of [...JOBS, 'E06-tests']) repo.branch(`ready/${job}`, planted(job));
    const { group, output, runs } = await together(repo);
    expect(group.good).toHaveLength(8);
    expect(output).toBe('any=true\nmore=true\n');
    expect(runs).toHaveLength(2);
  });
  it.concurrent('leaves a branch alone that the gate did not call green for exactly this commit', async () => {
    const repo = quickRepo();
    const { sha } = repo.branch('ready/E04-tests', planted('E04-tests'));
    repo.branch('ready/K12-tests', planted('K12-tests'));
    repo.fake(
      'gh',
      `process.stdout.write(process.argv.join(' ').includes('head_sha=${sha}') ? 'success' : 'failure');`,
    );
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: group.bad }).toEqual({ good: ['E04-tests'], bad: [] });
  });
  it.concurrent('hands over what the tests of a built packet say, and a second look that found nothing', async () => {
    const test = { 'tests/packets/K12/ACT-1.test.ts': ACT_1 };
    const repo = quickRepo({ ...test, 'build/ledger.json': json({ merged: ['K12-tests'] }) });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': BUILT });
    const pass = { id: 'ACT-1', status: 'pass', packet: 'K12' };
    expect((await together(repo)).lines).toEqual([pass]);
    expect(await landWhatIsThere(repo)).toMatchObject({ ok: true });
    repo.branch('ready/K12-check', { 'tests/packets/K12/found/LOOK.md': '- Nothing\n' });
    expect(await together(repo)).toMatchObject({
      lines: [pass, { id: 'LOOK-K12', status: 'pass', packet: 'K12' }],
      group: { reopen: [] },
    });
  });
  it.concurrent("takes a checker's failing test all the same, and opens the packet again", async () => {
    const files = { 'tests/packets/K12/ACT-1.test.ts': ACT_1, 'packages/audit/index.ts': BUILT };
    const merged = ['K12-build', 'K12-tests'];
    const repo = quickRepo({ ...files, 'build/ledger.json': json({ merged }) });
    const found = ACT_1.replace('packages/audit', '../packages/audit').replace('noted: a mail', 'a fault');
    repo.branch('ready/K12-check', { 'tests/packets/K12/found/empty.test.ts': found });
    const { group, lines } = await together(repo);
    expect({ good: names(group.good), bad: group.bad }).toEqual({ good: ['K12-check'], bad: [] });
    expect(group.reopen).toEqual(['K12']);
    expect(lines.map((line) => line.id)).not.toContain('LOOK-K12');
  });
  it.concurrent('sees it with the real gate when one takes away what the other uses', async () => {
    const repo = new Repo();
    const uses = `import { wide } from '../tokens/index.ts';\n\nexport const note = (what: string): string => what.repeat(wide);\n`;
    repo.branch('ready/F05-build', { 'packages/tokens/index.ts': 'export const gap = 4;\n' });
    repo.branch('ready/K12-build', { 'packages/audit/index.ts': uses });
    const { group } = await together(repo);
    expect({ good: names(group.good), bad: names(group.bad) }).toEqual({ good: ['F05-build'], bad: ['K12-build'] });
    expect(group.bad[0]?.why).toContain('packages/audit/index.ts');
  });
};
export const groupTests = (): void => {
  describe('GAT-2, branches put together', () => {
    someAreBad();
    whoIsAsked();
  });
};
