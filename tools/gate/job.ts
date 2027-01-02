import { jobsOf, makeTests, readRules } from '../../build/lib.mjs';
import { listed, readJson, run } from '../repo/run.ts';

export type Packet = {
  id: string;
  title: string;
  gate: string;
  owns: string[];
  once?: string[];
  tests: string;
  needs: string[];
  screens: string[];
  weight: number;
};
export type Kind = 'tests' | 'build' | 'check';
export type Test = { on?: 'web' | 'phone'; id: string; from: string; kind: string; packet: string; check: string };
export type Job = { name: string; packet: Packet; kind: Kind; packets: Packet[]; tests: Test[]; base: string };

const nameOfMain = (): string => process.env.GATE_BASE ?? 'origin/main';
const isHere = (commit: string): boolean => run('git', ['rev-parse', '--verify', '--quiet', `${commit}^{commit}`]).ok;
/** Where this branch left main. Everything after it is this job's work. */
export const baseOf = (): string => {
  const main = nameOfMain();
  if (!isHere(main)) return 'HEAD';
  const found = run('git', ['merge-base', main, 'HEAD']);
  // With any other base nothing would count as changed, and the gate would let everything through.
  if (!found.ok) throw new Error(`${main} and this branch share no commit in this clone. Run: git fetch --unshallow`);
  return found.data.trim();
};

export const findJob = (name: string): Job => {
  const { packets } = readJson<{ packets: Packet[] }>('build/packets.json');
  const { screens } = readJson<{ screens: unknown[] }>('design/screens.json');
  const { motions } = readJson<{ motions: unknown[] }>('design/motion.json');
  const { parts } = readJson<{ parts: unknown[] }>('design/parts.json');
  const [id = '', kind = ''] = name.split('-');
  const packet = packets.find((p) => p.id === id);
  if (!packet) throw new Error(`There's no packet ${id}. See: node build/next.mjs`);
  const { rules } = readRules();
  const kinds = jobsOf(packet, rules) as string[];
  if (name !== `${id}-${kind}` || !kinds.includes(kind)) throw new Error(`${id} has these jobs: ${kinds.join(', ')}`);
  const all = makeTests(rules, packets, screens, motions, parts) as Test[];
  // Without main nothing would count as changed, and the gate would let everything through.
  if (!isHere(nameOfMain())) throw new Error(`${nameOfMain()} isn't here. Run: git fetch origin main`);
  return { name, packet, kind: kind as Kind, packets, tests: all.filter((t) => t.packet === id), base: baseOf() };
};

/** What this branch committed, and nothing that only lies in the folder. */
export const isCommitted = (base: string): ((path: string) => boolean) => {
  const paths = new Set(listed('diff', '--name-only', '--no-renames', base, 'HEAD'));
  return (path) => paths.has(path);
};

/** Every file this branch changed, also the ones nobody has committed yet. */
export const changedFiles = (base: string): { path: string; isLink: boolean }[] => {
  // First how it changed, such as ":100644 120000 1a2b 3c4d T", then its name, and so on. 120000 is a link.
  const raw = listed('diff', '--raw', '--no-renames', base);
  const known = raw.flatMap((how, i) => (i % 2 ? [] : [{ path: raw[i + 1] ?? '', isLink: /^:\d+ 120000 /.test(how) }]));
  const fresh = listed('ls-files', '-o', '--exclude-standard').map((path) => ({ path, isLink: false }));
  return [...known, ...fresh];
};
