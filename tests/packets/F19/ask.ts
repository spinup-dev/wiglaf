// One question to tools/gate about a job's branch in a small repo.
import type { Files, Repo } from './help.ts';

/** Asks one function of tools/gate in the small repo, where the whole gate would say the same but slower. */
const ASK = `
const [, root, name, what] = process.argv;
const from = (file) => import(root + '/tools/gate/' + file + '.ts');
const { findJob } = await from('job');
const { scopeFaults } = await from('scope');
const { missingTests, runVitest, tooEarly } = await from('tests');
const { pictureFaults } = await from('later');
const job = findJob(name);
const ways = {
  scope: () => scopeFaults(job),
  missing: () => missingTests(job),
  early: () => tooEarly(job, runVitest(job.packet.tests)),
  pictures: () => pictureFaults(job),
  seen: () => job.tests.filter((t) => t.kind === 'visual').map((t) => t.id),
};
process.stdout.write('\\n' + JSON.stringify(ways[what]()));
`;
export type What = 'scope' | 'missing' | 'early' | 'pictures' | 'seen';
export const ask = async (repo: Repo, job: string, what: What, env: Files = {}): Promise<string[]> => {
  const args = ['--input-type=module', '-e', ASK, repo.root, job, what];
  const said = await repo.node(args, { GATE_BASE: 'origin/main', ...env });
  if (!said.ok) throw new Error(said.out);
  return JSON.parse(said.out.split('\n').at(-1) ?? '') as string[];
};
