import { jobsOf, makeTests, readRules } from '../../build/lib.mjs';
import { readJson, run } from '../repo/run.ts';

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

/** Where this branch left main. Everything after it is this job's work. */
export const baseOf = (): string => {
  const from = process.env.GATE_BASE ?? 'origin/main';
  const found = run('git', ['merge-base', from, 'HEAD']);
  return found.ok ? found.data.trim() : 'HEAD';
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
  if (!kinds.includes(kind)) throw new Error(`${id} has these jobs: ${kinds.join(', ')}`);
  const all = makeTests(rules, packets, screens, motions, parts) as Test[];
  // Without main nothing would count as changed, and the gate would let everything through.
  const from = process.env.GATE_BASE ?? 'origin/main';
  if (!run('git', ['rev-parse', '--verify', '--quiet', `${from}^{commit}`]).ok)
    throw new Error(`${from} isn't here. Run: git fetch origin main`);
  return { name, packet, kind: kind as Kind, packets, tests: all.filter((t) => t.packet === id), base: baseOf() };
};

/** What this branch committed, and nothing that only lies in the folder. */
export const isCommitted = (base: string): ((path: string) => boolean) => {
  const paths = new Set(run('git', ['diff', '--name-only', '--no-renames', base, 'HEAD']).data.split('\n'));
  return (path) => paths.has(path);
};

/** Every file this branch changed, also the ones nobody has committed yet. */
export const changedFiles = (base: string): { path: string; how: string }[] => {
  const listed = run('git', ['diff', '--name-status', '--no-renames', base]).data;
  const fresh = run('git', ['ls-files', '-o', '--exclude-standard']).data;
  const known = listed
    .split('\n')
    .filter(Boolean)
    .map((line) => ({ how: line[0] ?? 'M', path: line.split('\t')[1] ?? '' }));
  return [
    ...known,
    ...fresh
      .split('\n')
      .filter(Boolean)
      .map((path) => ({ how: 'A', path })),
  ];
};
