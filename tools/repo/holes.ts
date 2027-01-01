// STK-5: no package with a known serious hole, also below one we picked. It asks npm's list, and RustSec's through cargo deny.
import { command, readJson, run, there } from './run.ts';
import type { Stack } from './stack.ts';

type Advisory = {
  module_name: string;
  severity: string;
  title: string;
  vulnerable_versions: string;
  github_advisory_id?: string;
  findings?: { version: string }[];
};
const SERIOUS = new Set(['high', 'critical']);

/** accepted in stack.json: "domutils 3.2.2": "why, and when to look again" */
export const holeFaults = (advisories: Advisory[], accepted: Record<string, string>): string[] =>
  advisories
    .filter((a) => SERIOUS.has(a.severity))
    .filter(
      (a) =>
        !(a.findings ?? []).every((f) => (accepted[`${a.module_name} ${f.version}`] ?? '').trim().length > 15) ||
        !a.findings?.length,
    )
    .map(
      (a) =>
        `${a.module_name} ${a.vulnerable_versions}: ${a.title} (${a.severity}${a.github_advisory_id ? `, ${a.github_advisory_id}` : ''})`,
    );

const fromNpm = (): string[] => {
  const asked = run('pnpm', ['audit', '--json']);
  if (!asked.data.trim().startsWith('{')) return [`npm's list can't be asked: ${asked.out.slice(0, 200)}`];
  const answer = JSON.parse(asked.data) as {
    advisories?: Record<string, Advisory>;
    error?: { message: string };
  };
  if (answer.error) return [`npm's list can't be asked: ${answer.error.message}`];
  const stack = readJson<Stack & { pnpm: { accepted?: Record<string, string> } }>('build/stack.json');
  return holeFaults(Object.values(answer.advisories ?? {}), stack.pnpm.accepted ?? {});
};
const fromRust = (): string[] => {
  if (!there('Cargo.lock')) return [];
  const asked = run('cargo', ['deny', '--config', 'build/rules/deny.toml', 'check']);
  if (/no such command/.test(asked.out)) return process.env.CI ? ['cargo deny is missing here, and CI needs it'] : [];
  return asked.ok ? [] : [`cargo deny: ${asked.out.slice(0, 2000)}`];
};
export const knownHoles = (): string[] => [...fromNpm(), ...fromRust()];

await command(import.meta.url, knownHoles, 'No serious hole is known in any package.');
